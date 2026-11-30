import {
  AwsClientFactory,
  awsConfigSchema,
  SecretsManagerSecretSource,
  SqsLambdaHandler,
} from '@platform/adapters-aws';
import {
  type ConfigEnv,
  ConfigLoader,
  EnvironmentSecretResolver,
  SecretsMap,
} from '@platform/config';
import { SystemClock } from '@platform/kernel';
import { AlarmMetric, AlarmMetricsReader } from '@platform/observability';
import { SchedulingMode } from '@platform/scheduling';
import { ApiGatewayRequestMapper } from '../../lambda/api-gateway-request-mapper.js';
import { ApiGatewayResponseMapper } from '../../lambda/api-gateway-response-mapper.js';
import type { ApiGatewayHttpEvent } from '../../lambda/api-gateway-http-event.js';
import type { ApiGatewayHttpResponse } from '../../lambda/api-gateway-http-response.js';
import type { LambdaHttpHandler } from '../../lambda/lambda-http-handler.js';
import type { LambdaSqsHandler } from '../../lambda/lambda-sqs-handler.js';
import { LatticeEventTranslator } from '../../lambda/lattice-event-translator.js';
import { LatticeIdentityForwarding } from '../../lambda/lattice-identity-forwarding.enum.js';
import type { LatticeHttpEvent } from '../../lambda/lattice-http-event.js';
import type { LatticeHttpResponse } from '../../lambda/lattice-http-response.js';
import { LoopbackForwarder } from '../../lambda/loopback-forwarder.js';
import type { ServiceDefinition } from '../../service-definition.js';
import type { ServiceAddress } from '../bootstrap/running-service.js';
import { ServiceBootstrap } from '../bootstrap/service-bootstrap.js';
import type { LambdaBootstrapOptions } from './lambda-bootstrap-options.js';

/**
 * Startup of a service as a Lambda function. The service is the same HTTP process
 * as always, started only once on loopback per warm container;
 * each event is forwarded to it. No timers of its own, because Lambda
 * freezes the container between invocations. VPC Lattice events reach it too, for the internal API only: they are
 * translated to the same request, with the caller identity Lattice authenticated, and forwarded to the Lattice target
 * listener of the service, also on loopback. API Gateway and function URL events go to the public listener without any
 * `x-amzn-lattice-identity` header, so only a Lattice event carries a caller identity. A consumer function starts the
 * service without HTTP and hands each SQS batch to its `SqsLambdaHandler`. Before the configuration is validated, the
 * variables that `SECRETS_MAP` names receive the current values of their secrets, once per execution environment, and
 * the telemetry takes its OTLP export headers from them. Every invocation flushes the telemetry before it returns,
 * because Lambda may freeze the environment right after, waiting at most `telemetryFlushTimeoutMs` for it, and each 5xx answer adds to the `HttpServerErrors` alarm
 * counter of the service.
 */
export class LambdaBootstrap {
  private static readonly FIRST_SERVER_ERROR = 500;
  private static readonly TELEMETRY_FLUSH_TIMEOUT_MS = 2000;

  /**
   * Returns the function `handler`, for API Gateway events and for VPC Lattice events under `/internal/operations/`
   * (any other Lattice path answers 404 without starting the service). The startup, secrets included, happens on the first
   * invocation and is retried if it fails.
   * @param definition Service definition.
   * @param options Bootstrap options and the source of the secrets of `SECRETS_MAP`.
   * @returns The Lambda handler.
   */
  static http(
    definition: ServiceDefinition,
    options: LambdaBootstrapOptions = {},
  ): LambdaHttpHandler {
    const ensureStarted = LambdaBootstrap.startedOnce(() =>
      LambdaBootstrap.start(definition, options),
    );
    const lattice = new LatticeEventTranslator();
    const route = async (
      event: ApiGatewayHttpEvent | LatticeHttpEvent,
    ): Promise<ApiGatewayHttpResponse | LatticeHttpResponse> => {
      if (!lattice.accepts(event)) {
        return (await ensureStarted()).forward(event);
      }
      if (!lattice.isInternalCall(event)) {
        return lattice.notFound();
      }
      return lattice.toLatticeResponse(
        await (
          await ensureStarted()
        ).forwardLattice(lattice.toApiGatewayEvent(event)),
      );
    };
    const handle = (
      event: ApiGatewayHttpEvent | LatticeHttpEvent,
    ): Promise<ApiGatewayHttpResponse | LatticeHttpResponse> =>
      LambdaBootstrap.flushedAfter(options, () => route(event));
    return handle as LambdaHttpHandler;
  }

  /**
   * Returns the function `consumer`, for the SQS event source of the queue of `QUEUE_URL`: it answers each batch with
   * the ids of the messages that must come back as `batchItemFailures`. The startup, secrets included, happens on the
   * first invocation and is retried if it fails.
   * @param definition Service definition.
   * @param options Bootstrap options and the source of the secrets of `SECRETS_MAP`.
   * @returns The Lambda handler.
   */
  static consumer(
    definition: ServiceDefinition,
    options: LambdaBootstrapOptions = {},
  ): LambdaSqsHandler {
    const ensureStarted = LambdaBootstrap.startedOnce(() =>
      LambdaBootstrap.startConsumer(definition, options),
    );
    return (event) =>
      LambdaBootstrap.flushedAfter(options, async () =>
        (await ensureStarted()).handle(event),
      );
  }

  private static async flushedAfter<T>(
    options: LambdaBootstrapOptions,
    invocation: () => Promise<T>,
  ): Promise<T> {
    try {
      return await invocation();
    } finally {
      await LambdaBootstrap.flushWithin(options);
    }
  }

  private static async flushWithin(
    options: LambdaBootstrapOptions,
  ): Promise<void> {
    if (options.telemetry === undefined) return;
    let timer: NodeJS.Timeout | undefined;
    const deadline = new Promise<void>((resolve) => {
      timer = setTimeout(
        resolve,
        options.telemetryFlushTimeoutMs ??
          LambdaBootstrap.TELEMETRY_FLUSH_TIMEOUT_MS,
      );
    });
    try {
      await Promise.race([
        options.telemetry.forceFlush().catch(() => undefined),
        deadline,
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  private static startedOnce<T>(start: () => Promise<T>): () => Promise<T> {
    let starting: Promise<T> | undefined;
    return () => {
      starting ??= start().catch((error: unknown) => {
        starting = undefined;
        throw error;
      });
      return starting;
    };
  }

  private static async startConsumer(
    definition: ServiceDefinition,
    options: LambdaBootstrapOptions,
  ): Promise<SqsLambdaHandler> {
    const { secrets, ...bootstrap } = options;
    const running = await ServiceBootstrap.consumer(definition, {
      ...bootstrap,
      env: await LambdaBootstrap.withSecrets(options, secrets),
      schedulingMode: options.schedulingMode ?? SchedulingMode.External,
      termination: null,
    });
    return running.app.get(SqsLambdaHandler, { strict: false });
  }

  private static async start(
    definition: ServiceDefinition,
    options: LambdaBootstrapOptions,
  ): Promise<{
    forward: LoopbackForwarder['forward'];
    forwardLattice: LoopbackForwarder['forward'];
  }> {
    const { secrets, alarmMetrics, ...bootstrap } = options;
    const env = await LambdaBootstrap.withSecrets(options, secrets);
    const running = await ServiceBootstrap.http(definition, {
      ...bootstrap,
      env,
      schedulingMode: options.schedulingMode ?? SchedulingMode.External,
      http: { ...options.http, port: 0, host: '127.0.0.1', latticePort: 0 },
      termination: null,
    });
    const address = running.address;
    const latticeAddress = running.latticeAddress;
    if (address === undefined || latticeAddress === undefined) {
      await running.stop();
      throw new Error(
        `${definition.name} did not report the loopback addresses; the function cannot forward requests`,
      );
    }
    const alarms =
      alarmMetrics ?? new AlarmMetricsReader(new SystemClock()).read(env);
    const counted =
      (forwarder: LoopbackForwarder): LoopbackForwarder['forward'] =>
      async (event) => {
        const response = await forwarder.forward(event);
        if (response.statusCode >= LambdaBootstrap.FIRST_SERVER_ERROR) {
          alarms.count(AlarmMetric.HttpServerErrors);
        }
        return response;
      };
    return {
      forward: counted(
        LambdaBootstrap.forwarderTo(address, LatticeIdentityForwarding.Drop),
      ),
      forwardLattice: counted(
        LambdaBootstrap.forwarderTo(
          latticeAddress,
          LatticeIdentityForwarding.Forward,
        ),
      ),
    };
  }

  private static forwarderTo(
    address: ServiceAddress,
    identity: LatticeIdentityForwarding,
  ): LoopbackForwarder {
    return new LoopbackForwarder(
      `http://${address.host}:${address.port}`,
      new ApiGatewayRequestMapper(identity),
      new ApiGatewayResponseMapper(),
      globalThis.fetch,
    );
  }

  private static async withSecrets(
    options: LambdaBootstrapOptions,
    secrets: LambdaBootstrapOptions['secrets'],
  ): Promise<ConfigEnv> {
    const env = await LambdaBootstrap.resolveSecrets(
      options.env ?? process.env,
      secrets,
    );
    options.telemetry?.useExportHeaders(env);
    return env;
  }

  private static async resolveSecrets(
    env: ConfigEnv,
    secrets: LambdaBootstrapOptions['secrets'],
  ): Promise<ConfigEnv> {
    if (secrets !== undefined) {
      return new EnvironmentSecretResolver(secrets).resolve(env);
    }
    if ((env[SecretsMap.VARIABLE] ?? '').trim() === '') {
      return env;
    }
    const client = new AwsClientFactory().secretsManager(
      new ConfigLoader(env).load(
        awsConfigSchema.pick({ AWS_REGION: true, AWS_ENDPOINT_URL: true }),
      ),
    );
    try {
      return await new EnvironmentSecretResolver(
        new SecretsManagerSecretSource(client),
      ).resolve(env);
    } finally {
      client.destroy();
    }
  }
}
