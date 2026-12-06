import type { DynamicModule, NestApplicationOptions } from '@nestjs/common';
import type { ServiceDefinition } from '../../service-definition.ts';
import { ServiceDefinitionValidator } from '../../service-definition-validator.ts';
import { LatticeTargetServer } from '../runtime/lattice-target-server.ts';
import { QueueConsumption } from '../runtime/queue-consumption.enum.ts';
import { ServiceHostModule } from '../runtime/service-host.module.ts';
import { NestServiceApplicationFactory } from './nest-service-application-factory.ts';
import { ProcessTermination } from './process-termination.ts';
import { RunningService, type ServiceAddress } from './running-service.ts';
import type { ServiceApplicationFactory } from './service-application-factory.ts';
import type { ServiceBootstrapOptions } from './service-bootstrap-options.ts';

/**
 * Startup of a service process. `main.ts` calls `http`, `worker.ts` calls `worker`, a one-off entry calls `task` and
 * `LambdaBootstrap.consumer` calls `consumer`.
 */
export class ServiceBootstrap {
  private static readonly DEFAULT_PORT = 3000;
  private static readonly DEFAULT_HOST = '0.0.0.0';
  private static readonly DEFAULT_GRACE_MS = 10_000;
  private static readonly NEST_OPTIONS: NestApplicationOptions = {
    abortOnError: false,
    logger: ['error', 'warn'],
  };

  /**
   * Process with an HTTP server: creates the application with `ServiceHostModule`, listens and stops on SIGTERM or
   * SIGINT, draining the requests in flight before anything they use closes. With `http.latticePort` it also listens on
   * the Lattice target port, on the same host. When the configuration or a `listen` fails, the application is closed
   * before the error propagates.
   * @param definition Service definition.
   * @param options HTTP and shutdown options.
   * @returns The running service.
   */
  static async http(
    definition: ServiceDefinition,
    options: ServiceBootstrapOptions = {},
  ): Promise<RunningService> {
    const host = ServiceBootstrap.host(definition, options);
    const app = await ServiceBootstrap.applications(options).http(
      host,
      options.http?.adapter,
      ServiceBootstrap.NEST_OPTIONS,
    );
    const hostname = options.http?.host ?? ServiceBootstrap.DEFAULT_HOST;
    const latticePort = options.http?.latticePort;
    let latticeAddress: ServiceAddress | undefined;
    try {
      await options.http?.configurer?.configure(app);
      await app.listen(
        options.http?.port ?? ServiceBootstrap.DEFAULT_PORT,
        hostname,
      );
      if (latticePort !== undefined) {
        latticeAddress = await app
          .get(LatticeTargetServer)
          .listen(latticePort, hostname);
      }
    } catch (error) {
      await app.close();
      throw error;
    }
    return new RunningService(
      definition.name,
      app,
      options.shutdownGraceMs ?? ServiceBootstrap.DEFAULT_GRACE_MS,
      ServiceBootstrap.addressOf(app.getHttpServer()),
      ServiceBootstrap.termination(options),
      latticeAddress,
    );
  }

  /**
   * Long-running process without an HTTP server: jobs and the consumers of the queues of the service. It stops on
   * SIGTERM or SIGINT.
   * @param definition Service definition.
   * @param options Shutdown options.
   * @returns The running service.
   */
  static worker(
    definition: ServiceDefinition,
    options: ServiceBootstrapOptions = {},
  ): Promise<RunningService> {
    return ServiceBootstrap.withoutHttp(
      definition,
      options,
      QueueConsumption.Poll,
    );
  }

  /**
   * One-off process without an HTTP server, such as a seed or a tenant move: it never polls the queues of the service.
   * @param definition Service definition.
   * @param options Shutdown options.
   * @returns The running service.
   */
  static task(
    definition: ServiceDefinition,
    options: ServiceBootstrapOptions = {},
  ): Promise<RunningService> {
    return ServiceBootstrap.withoutHttp(
      definition,
      options,
      QueueConsumption.None,
    );
  }

  /**
   * Process without an HTTP server that handles the batches Lambda delivers from the queue of `QUEUE_URL`: it polls
   * nothing, and its `SqsLambdaHandler` takes each batch.
   * @param definition Service definition.
   * @param options Shutdown options.
   * @returns The running service.
   * @throws InvalidServiceDefinitionError if `QUEUE_URL` does not name a queue of the contract.
   */
  static consumer(
    definition: ServiceDefinition,
    options: ServiceBootstrapOptions = {},
  ): Promise<RunningService> {
    return ServiceBootstrap.withoutHttp(
      definition,
      options,
      QueueConsumption.Deliveries,
    );
  }

  private static async withoutHttp(
    definition: ServiceDefinition,
    options: ServiceBootstrapOptions,
    queueConsumption: QueueConsumption,
  ): Promise<RunningService> {
    const app = await ServiceBootstrap.applications(options).worker(
      ServiceBootstrap.host(definition, options, queueConsumption),
      ServiceBootstrap.NEST_OPTIONS,
    );
    return new RunningService(
      definition.name,
      app,
      options.shutdownGraceMs ?? ServiceBootstrap.DEFAULT_GRACE_MS,
      undefined,
      ServiceBootstrap.termination(options),
    );
  }

  private static termination(
    options: ServiceBootstrapOptions,
  ): ProcessTermination | undefined {
    return options.termination === null
      ? undefined
      : new ProcessTermination(options.termination ?? process);
  }

  private static applications(
    options: ServiceBootstrapOptions,
  ): ServiceApplicationFactory {
    return options.applications ?? new NestServiceApplicationFactory();
  }

  private static host(
    definition: ServiceDefinition,
    options: ServiceBootstrapOptions,
    queueConsumption = QueueConsumption.None,
  ): DynamicModule {
    new ServiceDefinitionValidator().validate(definition);
    return ServiceHostModule.forService(definition, {
      env: options.env ?? process.env,
      ...(options.telemetry === undefined
        ? {}
        : { telemetry: options.telemetry }),
      ...(options.adapters === undefined ? {} : { adapters: options.adapters }),
      ...(options.publisher === undefined
        ? {}
        : { publisher: options.publisher }),
      ...(options.schedulingMode === undefined
        ? {}
        : { schedulingMode: options.schedulingMode }),
      queueConsumption,
      ...(options.overrides === undefined
        ? {}
        : { overrides: options.overrides }),
    });
  }

  private static addressOf(server: unknown): ServiceAddress | undefined {
    if (!ServiceBootstrap.isAddressable(server)) {
      return undefined;
    }
    const address = server.address();
    if (typeof address !== 'object' || address === null) {
      return undefined;
    }
    if (
      'address' in address &&
      'port' in address &&
      typeof address.address === 'string' &&
      typeof address.port === 'number'
    ) {
      return { host: address.address, port: address.port };
    }
    return undefined;
  }

  private static isAddressable(
    server: unknown,
  ): server is { address(): unknown } {
    return (
      typeof server === 'object' &&
      server !== null &&
      'address' in server &&
      typeof server.address === 'function'
    );
  }
}
