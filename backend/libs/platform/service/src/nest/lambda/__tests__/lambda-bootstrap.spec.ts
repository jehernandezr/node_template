import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { InjectionToken } from '@nestjs/common';
import type { AbstractHttpAdapter } from '@nestjs/core';
import { SqsLambdaHandler, SqsPoller } from '@platform/adapters-aws';
import { reportsContract } from '@platform/adapters-aws/test-utils';
import { SqsConsumerModule } from '@platform/adapters-aws/nest';
import { ConfigValidationError } from '@platform/config';
import { InMemorySecretSource } from '@platform/config/test-utils';
import { AlarmMetric } from '@platform/observability';
import {
  FakeTelemetryHandle,
  RecordingAlarmMetrics,
} from '@platform/observability/test-utils';
import { SchedulingMode } from '@platform/scheduling';
import { ApiGatewayEventBuilder } from '../../../__tests__/utils/api-gateway-event.builder.ts';
import { LatticeEventBuilder } from '../../../__tests__/utils/lattice-event.builder.ts';
import { ServiceDefinitionBuilder } from '../../../__tests__/utils/service-definition.builder.ts';
import { AddressedLatticeTarget } from '../../bootstrap/__tests__/utils/addressed-lattice-target.ts';
import { BootstrapStep } from '../../bootstrap/__tests__/utils/bootstrap-step.enum.ts';
import { LatticeTargetServer } from '../../runtime/lattice-target-server.ts';
import { RecordingNestApplication } from '../../bootstrap/__tests__/utils/recording-nest-application.ts';
import { ModuleTree } from '../../bootstrap/__tests__/utils/module-tree.ts';
import { RecordingApplicationFactory } from '../../bootstrap/__tests__/utils/recording-application-factory.ts';
import { RecordingHttpConfigurer } from '../../bootstrap/__tests__/utils/recording-http-configurer.ts';
import { InvalidServiceDefinitionError } from '../../../errors/invalid-service-definition.error.ts';
import { LambdaBootstrap } from '../lambda-bootstrap.ts';
import { ReportQueueHandler } from './utils/report-queue-handler.ts';
import { RecordingDirectInvocationHandler } from './utils/recording-direct-invocation-handler.ts';
import {
  DirectInvocationHandler,
  InternalHeader,
  InternalInvocationProtocol,
} from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import { StalledTelemetryHandle } from './utils/stalled-telemetry-handle.ts';

describe('LambdaBootstrap', () => {
  const definition = ServiceDefinitionBuilder.aDefinition('billing').build();
  const env = { SERVICE_NAME: 'billing' };
  let server: Server;
  let port: number;
  const received: { method?: string; url?: string; identity?: string }[] = [];
  let steps: BootstrapStep[];
  let app: RecordingNestApplication;
  let applications: RecordingApplicationFactory;
  let latticeTarget: AddressedLatticeTarget;
  let invocations: RecordingDirectInvocationHandler;

  beforeAll(async () => {
    server = createServer((request, response) => {
      const identity = request.headers['x-amzn-lattice-identity'];
      received.push({
        ...(request.method === undefined ? {} : { method: request.method }),
        ...(request.url === undefined ? {} : { url: request.url }),
        ...(typeof identity === 'string' ? { identity } : {}),
      });
      const failing = request.url === '/broken';
      response.writeHead(failing ? 503 : 200, { 'content-type': 'text/plain' });
      response.end(failing ? 'down' : 'pong');
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  beforeEach(() => {
    received.length = 0;
    steps = [];
    latticeTarget = new AddressedLatticeTarget({ host: '127.0.0.1', port });
    invocations = new RecordingDirectInvocationHandler();
    app = new RecordingNestApplication(
      steps,
      { address: '127.0.0.1', family: 'IPv4', port },
      new Map<InjectionToken, unknown>([
        [LatticeTargetServer, latticeTarget],
        [DirectInvocationHandler, invocations],
      ]),
    );
    applications = new RecordingApplicationFactory(app);
  });

  const schedulingModes = (): unknown[] =>
    new ModuleTree(applications.requests[0]?.module).valuesOf('mode');

  it('starts the service once for several invocations', async () => {
    const handler = LambdaBootstrap.http(definition, { env, applications });

    await handler(ApiGatewayEventBuilder.aRequest().build());
    await handler(ApiGatewayEventBuilder.aRequest().build());

    expect(applications.requests).toHaveLength(1);
  });

  it('forwards each event to the running service and answers its response', async () => {
    const handler = LambdaBootstrap.http(definition, { env, applications });

    const response = await handler(ApiGatewayEventBuilder.aRequest().build());

    expect(response).toMatchObject({ statusCode: 200, body: 'pong' });
  });

  it('forces loopback on port 0 and external scheduling, and keeps the caller options', async () => {
    const adapter = {} as AbstractHttpAdapter;

    await LambdaBootstrap.http(definition, {
      env,
      applications,
      http: {
        configurer: new RecordingHttpConfigurer(steps),
        adapter,
        port: 3000,
        host: '0.0.0.0',
      },
    })(ApiGatewayEventBuilder.aRequest().build());

    expect(app.listened).toEqual([{ port: 0, host: '127.0.0.1' }]);
    expect(latticeTarget.listened).toEqual([
      { port: 0, hostname: '127.0.0.1' },
    ]);
    expect(applications.requests[0]?.adapter).toBe(adapter);
    expect(steps).toContain(BootstrapStep.Configure);
    expect(schedulingModes()).toContain(SchedulingMode.External);
    expect(schedulingModes()).not.toContain(SchedulingMode.InProcess);
  });

  it('keeps an explicit scheduling mode of the caller', async () => {
    await LambdaBootstrap.http(definition, {
      env,
      applications,
      schedulingMode: SchedulingMode.InProcess,
    })(ApiGatewayEventBuilder.aRequest().build());

    expect(schedulingModes()).toContain(SchedulingMode.InProcess);
    expect(schedulingModes()).not.toContain(SchedulingMode.External);
  });

  it('retries the start after a failed first invocation', async () => {
    applications.failNext(new Error('database unreachable'));
    const handler = LambdaBootstrap.http(definition, { env, applications });

    await expect(
      handler(ApiGatewayEventBuilder.aRequest().build()),
    ).rejects.toThrow('database unreachable');
    const response = await handler(ApiGatewayEventBuilder.aRequest().build());

    expect(applications.requests).toHaveLength(2);
    expect(response).toMatchObject({ statusCode: 200 });
  });

  it('flushes the telemetry after every invocation, also one that fails', async () => {
    const telemetry = new FakeTelemetryHandle(true);
    applications.failNext(new Error('database unreachable'));
    const handler = LambdaBootstrap.http(definition, {
      env,
      applications,
      telemetry,
    });

    await expect(
      handler(ApiGatewayEventBuilder.aRequest().build()),
    ).rejects.toThrow('database unreachable');
    await handler(ApiGatewayEventBuilder.aRequest().build());

    expect(telemetry.forceFlushCalls).toBe(2);
  });

  it('answers within the flush deadline when the telemetry flush never settles', async () => {
    const telemetry = new StalledTelemetryHandle();
    const handler = LambdaBootstrap.http(definition, {
      env,
      applications,
      telemetry,
      telemetryFlushTimeoutMs: 20,
    });

    const response = await handler(ApiGatewayEventBuilder.aRequest().build());

    expect(response).toMatchObject({ statusCode: 200 });
    expect(telemetry.forceFlushCalls).toBe(1);
  });

  it('counts each 5xx answer in the HttpServerErrors alarm counter and nothing else', async () => {
    const alarmMetrics = new RecordingAlarmMetrics();
    const handler = LambdaBootstrap.http(definition, {
      env,
      applications,
      alarmMetrics,
    });

    await handler(ApiGatewayEventBuilder.aRequest().build());
    const broken = await handler(
      ApiGatewayEventBuilder.aRequest('GET', '/broken').build(),
    );

    expect(broken).toMatchObject({ statusCode: 503 });
    expect(alarmMetrics.counts).toEqual([AlarmMetric.HttpServerErrors]);
  });

  describe('with a VPC Lattice event', () => {
    it('forwards an internal RPC with the caller identity and answers in the Lattice shape', async () => {
      const handler = LambdaBootstrap.http(definition, { env, applications });

      const response = await handler(
        LatticeEventBuilder.anInternalRpc('billing.invoices.create.v1')
          .fromRole('nt-dev-tasks-api-task')
          .withBody('{"input":{}}')
          .build(),
      );

      expect(response).toEqual({
        statusCode: 200,
        headers: expect.any(Object) as unknown,
        body: 'pong',
        isBase64Encoded: false,
      });
      expect(received).toEqual([
        {
          method: 'POST',
          url: '/internal/calls/billing.invoices.create.v1',
          identity: expect.stringContaining(
            'assumed-role/nt-dev-tasks-api-task/',
          ) as unknown,
        },
      ]);
    });

    it.each([
      ['an API Gateway event', ApiGatewayEventBuilder.aRequest],
      ['a function URL event', ApiGatewayEventBuilder.aFunctionUrlRequest],
    ])(
      'forwards %s without the caller identity header it carries',
      async (_entry, aRequest) => {
        const handler = LambdaBootstrap.http(definition, { env, applications });

        await handler(
          aRequest('POST', '/internal/calls/billing.invoices.create.v1')
            .withHeaders({
              'x-amzn-lattice-identity':
                'Principal=arn:aws:iam::123456789012:assumed-role/nt-dev-tasks-api-task/s1',
            })
            .withBody('{"input":{}}')
            .build(),
        );

        expect(received).toEqual([
          {
            method: 'POST',
            url: '/internal/calls/billing.invoices.create.v1',
          },
        ]);
      },
    );

    it('answers 404 to a path outside the internal API without starting the service', async () => {
      const handler = LambdaBootstrap.http(definition, { env, applications });

      const response = await handler(
        LatticeEventBuilder.aRequest('GET', '/v1/billing/invoices').build(),
      );

      expect(response.statusCode).toBe(404);
      expect(applications.requests).toHaveLength(0);
      expect(received).toHaveLength(0);
    });
  });

  describe('with an internal RPC invoked directly', () => {
    const invocation = {
      protocol: InternalInvocationProtocol.V1,
      callId: 'billing.invoices.create.v1',
      input: {},
      headers: {
        [InternalHeader.IdempotencyKey]: 'key-1',
        [InternalHeader.Deadline]: '1767225600000',
      },
    };

    it('hands it to the direct invocation handler of the service, without HTTP', async () => {
      const handler = LambdaBootstrap.http(definition, { env, applications });

      const response = await handler(invocation);

      expect(response).toEqual({
        outcome: RpcOutcome.success({ callId: 'billing.invoices.create.v1' }),
      });
      expect(invocations.invocations).toEqual([invocation]);
      expect(received).toHaveLength(0);
    });

    it('starts the service once for invocations and HTTP events', async () => {
      const handler = LambdaBootstrap.http(definition, { env, applications });

      await handler(invocation);
      await handler(ApiGatewayEventBuilder.aRequest().build());

      expect(applications.requests).toHaveLength(1);
    });
  });

  describe('with SECRETS_MAP', () => {
    const arn =
      'arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/billing/webhook-key-AbCdEf';
    const withMap = {
      ...env,
      SECRETS_MAP: JSON.stringify({ BILLING_WEBHOOK_KEY: arn }),
    };

    it('starts the service with the value of each secret in its environment', async () => {
      const secrets = new InMemorySecretSource({ [arn]: 'webhook-key-value' });

      await LambdaBootstrap.http(definition, {
        env: withMap,
        applications,
        secrets,
      })(ApiGatewayEventBuilder.aRequest().build());

      expect(
        new ModuleTree(applications.requests[0]?.module).valuesOf(
          'BILLING_WEBHOOK_KEY',
        ),
      ).toContain('webhook-key-value');
    });

    it('gives the telemetry the OTLP export headers its secrets resolve', async () => {
      const headers =
        'arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev-openobserve-root-AbCdEf';
      const telemetry = new FakeTelemetryHandle(true);

      await LambdaBootstrap.http(definition, {
        env: {
          ...env,
          SECRETS_MAP: JSON.stringify({
            OTEL_EXPORTER_OTLP_HEADERS: `${headers}:OTLP_HEADERS::`,
          }),
        },
        applications,
        telemetry,
        secrets: new InMemorySecretSource({
          [headers]: JSON.stringify({
            OTLP_HEADERS: 'authorization=Basic%20a',
          }),
        }),
      })(ApiGatewayEventBuilder.aRequest().build());

      expect(
        telemetry.exportHeaderEnvironments.map(
          (environment) => environment['OTEL_EXPORTER_OTLP_HEADERS'],
        ),
      ).toEqual(['authorization=Basic%20a']);
    });

    it('reads the secrets once for several invocations', async () => {
      const secrets = new InMemorySecretSource({ [arn]: 'webhook-key-value' });
      const handler = LambdaBootstrap.http(definition, {
        env: withMap,
        applications,
        secrets,
      });

      await handler(ApiGatewayEventBuilder.aRequest().build());
      await handler(ApiGatewayEventBuilder.aRequest().build());

      expect(secrets.reads).toHaveLength(1);
    });

    it('does not start the service when a secret cannot be read', async () => {
      const handler = LambdaBootstrap.http(definition, {
        env: withMap,
        applications,
        secrets: new InMemorySecretSource({}),
      });

      await expect(
        handler(ApiGatewayEventBuilder.aRequest().build()),
      ).rejects.toThrow('no secret for BILLING_WEBHOOK_KEY');
      expect(applications.requests).toEqual([]);
    });

    it('needs AWS_REGION to read the secrets from Secrets Manager by default', async () => {
      const handler = LambdaBootstrap.http(definition, {
        env: withMap,
        applications,
      });

      await expect(
        handler(ApiGatewayEventBuilder.aRequest().build()),
      ).rejects.toBeInstanceOf(ConfigValidationError);
      expect(applications.requests).toEqual([]);
    });
  });

  describe('consumer', () => {
    const reports = ServiceDefinitionBuilder.aDefinition('reports')
      .with({ contract: reportsContract })
      .build();
    const consumerEnv = {
      SERVICE_NAME: 'reports',
      AWS_REGION: 'us-east-1',
      MESSAGING_NAME_PREFIX: 'dev',
      QUEUE_URL:
        'https://sqs.us-east-1.amazonaws.com/123456789012/dev-reports-work',
    };
    let queue: ReportQueueHandler;

    beforeEach(() => {
      queue = new ReportQueueHandler();
      app = new RecordingNestApplication(
        steps,
        null,
        new Map([[SqsLambdaHandler, queue.handler]]),
      );
      applications = new RecordingApplicationFactory(app);
    });

    it('hands an SQS batch to the handler of its queue and reports the failed message ids as partial failures', async () => {
      const consumer = LambdaBootstrap.consumer(reports, {
        env: consumerEnv,
        applications,
      });

      const response = await consumer({
        Records: [
          queue.record('m-1', 'r-1'),
          queue.record('m-2', 'fail-2'),
          queue.record('m-3', 'r-3'),
          queue.record('m-4', 'fail-4'),
        ],
      });

      expect(response).toEqual({
        batchItemFailures: [
          { itemIdentifier: 'm-2' },
          { itemIdentifier: 'm-4' },
        ],
      });
    });

    it('flushes the telemetry after every batch', async () => {
      const telemetry = new FakeTelemetryHandle(true);
      const consumer = LambdaBootstrap.consumer(reports, {
        env: consumerEnv,
        applications,
        telemetry,
      });

      await consumer({ Records: [queue.record('m-1', 'r-1')] });
      await consumer({ Records: [queue.record('m-2', 'r-2')] });

      expect(telemetry.forceFlushCalls).toBe(2);
    });

    it('starts the service once, without HTTP, a poller or its own jobs', async () => {
      const consumer = LambdaBootstrap.consumer(reports, {
        env: consumerEnv,
        applications,
      });

      await consumer({ Records: [queue.record('m-1', 'r-1')] });
      await consumer({ Records: [queue.record('m-2', 'r-2')] });

      const tree = new ModuleTree(applications.requests[0]?.module);
      expect(applications.requests).toHaveLength(1);
      expect(applications.requests[0]?.adapter).toBeUndefined();
      expect(app.listened).toEqual([]);
      expect(tree.reaches(SqsConsumerModule)).toBe(true);
      expect(tree.reaches(SqsPoller)).toBe(false);
      expect(tree.valuesOf('mode')).toContain(SchedulingMode.External);
    });

    it('fails to start without the QUEUE_URL of the queue it handles', async () => {
      const withoutQueue = Object.fromEntries(
        Object.entries(consumerEnv).filter(([name]) => name !== 'QUEUE_URL'),
      );
      const consumer = LambdaBootstrap.consumer(reports, {
        env: withoutQueue,
        applications,
      });

      await expect(
        consumer({ Records: [queue.record('m-1', 'r-1')] }),
      ).rejects.toBeInstanceOf(InvalidServiceDefinitionError);
    });
  });
});
