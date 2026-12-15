import type { DynamicModule } from '@nestjs/common';
import {
  AwsConfig,
  AwsCredentialsProvider,
  LambdaFunctionInvoker,
  type AwsSettings,
} from '@platform/adapters-aws';
import { CatalogIdempotencyStore } from '@platform/adapters-postgres';
import { AppConfig } from '@platform/config';
import { ConfigModule } from '@platform/config/nest';
import {
  HandlerUnitOfWork,
  InternalApiModule,
  InternalTransportKind,
} from '@platform/internal-api/nest';
import { Clock } from '@platform/kernel';
import type { ServiceDefinition } from '../../service-definition.ts';
import { ServiceInternalTransport } from '../../service-internal-api.ts';
import type { RuntimeAdapters } from './platform-runtime-options.ts';

/**
 * The internal API of a service: the calls it serves and those of its peers it calls, in process or over HTTP
 * with the settings the service resolves from its configuration, signed with the AWS credentials when AWS is
 * registered. With AWS, the peers that run on Lambda are invoked directly with the `LambdaFunctionInvoker`.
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
    const calls = Object.values(this.definition.contract.rpcs);
    const remoteRpcs = (this.definition.peerContracts ?? []).flatMap(
      (contract) => Object.values(contract.rpcs),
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
        rpcs: calls,
        remoteRpcs,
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
        invoker?: LambdaFunctionInvoker,
      ) => {
        const { functions, ...http } = resolveHttp(config, {
          clock,
          ...(credentials === undefined ||
          aws === undefined ||
          invoker === undefined
            ? {}
            : { aws: { credentials, region: aws.AWS_REGION, invoker } }),
        });
        return {
          rpcs: calls,
          remoteRpcs,
          http,
          ...(functions === undefined ? {} : { functions }),
        };
      },
      inject: [
        AppConfig,
        Clock,
        { token: AwsCredentialsProvider, optional: true },
        { token: AwsConfig.token, optional: true },
        { token: LambdaFunctionInvoker, optional: true },
      ],
      ...extras,
    });
  }

  /**
   * The shard of an internal RPC is the tenant its entry opens, so the idempotency key cannot live in a shard
   * that is not yet known: it goes to the catalog and the handler opens its own transactions.
   */
  private idempotency(): {
    processedStore: typeof CatalogIdempotencyStore;
    purgeableStore: typeof CatalogIdempotencyStore;
    unitOfWork: HandlerUnitOfWork;
  } {
    return {
      processedStore: CatalogIdempotencyStore,
      purgeableStore: CatalogIdempotencyStore,
      unitOfWork: HandlerUnitOfWork.Handler,
    };
  }
}
