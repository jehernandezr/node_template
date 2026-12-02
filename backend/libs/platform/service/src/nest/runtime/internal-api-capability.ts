import type { DynamicModule } from '@nestjs/common';
import {
  AwsConfig,
  AwsCredentialsProvider,
  type AwsSettings,
} from '@platform/adapters-aws';
import {
  CatalogIdempotencyStore,
  TypeOrmIdempotencyStore,
} from '@platform/adapters-postgres';
import { AppConfig } from '@platform/config';
import { ConfigModule } from '@platform/config/nest';
import {
  HandlerUnitOfWork,
  InternalApiModule,
  InternalTransportKind,
} from '@platform/internal-api/nest';
import { Clock } from '@platform/kernel';
import type { ServiceDefinition } from '../../service-definition.js';
import { ServiceInternalTransport } from '../../service-internal-api.js';
import type { RuntimeAdapters } from './platform-runtime-options.js';

/**
 * The internal API of a service: the operations it serves and those of its peers it calls, in process or over HTTP
 * with the settings the service resolves from its configuration, signed with the AWS credentials when AWS is
 * registered.
 */
export class InternalApiCapability {
  /**
   * @param definition Service definition.
   * @param adapters Adapters the runtime registers.
   */
  constructor(
    private readonly definition: ServiceDefinition,
    private readonly adapters: RuntimeAdapters,
  ) {}

  /**
   * `InternalApiModule`, built from the configuration when the service resolves HTTP settings. With AWS it reads the
   * region of `AwsConfig` itself, because `AwsModule` does not export that section.
   * @returns The module.
   */
  module(): DynamicModule {
    const operations = Object.values(this.definition.contract.operations);
    const remoteOperations = (this.definition.peerContracts ?? []).flatMap(
      (contract) => Object.values(contract.operations),
    );
    const resolveHttp = this.definition.internalApi?.http;
    const extras = {
      transport:
        this.definition.internalApi?.transport === ServiceInternalTransport.Http
          ? InternalTransportKind.Http
          : InternalTransportKind.InProcess,
      ...this.idempotency(),
    };
    if (resolveHttp === undefined) {
      return InternalApiModule.forRoot({
        operations,
        remoteOperations,
        ...extras,
      });
    }
    return InternalApiModule.forRootAsync({
      imports: this.adapters.aws ? [ConfigModule.forFeature(AwsConfig)] : [],
      useFactory: (
        config: AppConfig,
        clock: Clock,
        credentials?: AwsCredentialsProvider,
        aws?: AwsSettings,
      ) => ({
        operations,
        remoteOperations,
        http: resolveHttp(config, {
          clock,
          ...(credentials === undefined || aws === undefined
            ? {}
            : { aws: { credentials, region: aws.AWS_REGION } }),
        }),
      }),
      inject: [
        AppConfig,
        Clock,
        { token: AwsCredentialsProvider, optional: true },
        { token: AwsConfig.token, optional: true },
      ],
      ...extras,
    });
  }

  /**
   * With `requireScope` the shard of an internal operation is decided by its handler from the input (for example
   * the user and their home tenant), so the idempotency key cannot live in a shard that is not yet
   * known: it goes to the catalog and the handler opens its own transactions within its `ShardScope`.
   */
  private idempotency(): {
    processedStore: typeof TypeOrmIdempotencyStore;
    purgeableStore: typeof TypeOrmIdempotencyStore;
    unitOfWork: HandlerUnitOfWork;
  } {
    if (this.definition.sharding?.requireScope === true) {
      return {
        processedStore: CatalogIdempotencyStore,
        purgeableStore: CatalogIdempotencyStore,
        unitOfWork: HandlerUnitOfWork.Handler,
      };
    }
    return {
      processedStore: TypeOrmIdempotencyStore,
      purgeableStore: TypeOrmIdempotencyStore,
      unitOfWork: HandlerUnitOfWork.Shared,
    };
  }
}
