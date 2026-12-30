import { KernelModule } from '@platform/kernel/nest';
import { Module, type DynamicModule } from '@nestjs/common';
import {
  ValkeyCache,
  ValkeyRateLimiter,
  ValkeyRoutingCache,
  ValkeyShardDirectoryChannel,
} from '@platform/adapters-valkey';
import { ValkeyModule } from '@platform/adapters-valkey/nest';
import {
  SnsSqsEnvelopePublisher,
  SnsSqsMessageBus,
} from '@platform/adapters-aws';
import { AwsModule, SqsConsumerModule } from '@platform/adapters-aws/nest';
import {
  DirectoryShardLister,
  platformCatalogEntities,
  platformCatalogMigrations,
  platformShardEntities,
  platformShardMigrations,
  ShardedRelayScopes,
  TypeOrmDirectoryStore,
  TypeOrmIdempotencyStore,
  TypeOrmOutboxStore,
  TypeOrmProcessedMessageStore,
} from '@platform/adapters-postgres';
import { PostgresPlatformModule } from '@platform/adapters-postgres/nest';
import { ConfigModule } from '@platform/config/nest';
import { LoggerPort, MetricsPort } from '@platform/observability';
import { ObservabilityModule } from '@platform/observability/nest';
import { PersistenceModule } from '@platform/persistence/nest';
import { ResilienceModule } from '@platform/resilience/nest';
import { SchedulingMode } from '@platform/scheduling';
import { SchedulingModule } from '@platform/scheduling/nest';
import { ShardingModule } from '@platform/sharding/nest';
import { CacheModule } from '@platform/cache/nest';
import { RateLimitModule } from '@platform/rate-limit/nest';
import { MessagingModule } from '@platform/messaging/nest';
import {
  InternalApiModule,
  InternalTransportKind,
} from '@platform/internal-api/nest';
import { SmokeOrdersModule } from './orders/smoke-orders.module.ts';
import { SmokeRpcs } from './orders/smoke-rpcs.ts';
import { SmokeQueue } from './orders/smoke-queue.enum.ts';
import { SmokeTopology } from './orders/smoke-topology.ts';
import { SmokeTenantVerifier } from './orders/smoke-tenant-verifier.ts';
import { SmokeOrderEntity } from './orders/smoke-order.entity.ts';
import { CreateSmokeOrdersMigration } from './orders/create-smoke-orders.migration.ts';
import { SmokeService } from './smoke-service.enum.ts';
import { SmokeFailuresModule } from './smoke-failures.module.ts';
import { SmokeTenancyModule } from './smoke-tenancy.module.ts';
import type { ConfigEnv } from '@platform/config';
import type { TelemetryHandle } from '@platform/observability';

/**
 * Bootstrap input: the environment that validates the configuration and, if present, the telemetry that
 * `instrumentation.ts` already started. Without telemetry, `ObservabilityModule` starts its own.
 */
export interface SmokeEnvironment {
  readonly env: ConfigEnv;
  readonly telemetry?: TelemetryHandle;
}

/**
 * Reference composition of a service: the `AppModule` from the wiring guide with all the library
 * modules, compiled. `register` assembles it with the environment that validates the configuration.
 */
@Module({})
export class SmokeAppModule {
  /**
   * Composes the smoke app for an environment.
   * @param environment Database, Valkey and messaging settings.
   * @returns The root module.
   */
  static register(environment: SmokeEnvironment): DynamicModule {
    return {
      module: SmokeAppModule,
      imports: [
        ConfigModule.forRoot({ env: environment.env }),
        KernelModule,
        ObservabilityModule.forRoot({ telemetry: environment.telemetry }),
        ResilienceModule.forRoot(),
        SchedulingModule.forRoot({
          mode: SchedulingMode.InProcess,
          logger: LoggerPort,
          metrics: MetricsPort,
        }),
        ValkeyModule.forRoot({ connectionName: SmokeService.Name }),
        AwsModule.forRoot({
          messaging: {
            topology: SmokeTopology.topology,
            source: SmokeService.Name,
          },
        }),
        PersistenceModule.forRoot({
          shard: {
            entities: [...platformShardEntities, SmokeOrderEntity],
            migrations: [
              ...platformShardMigrations,
              CreateSmokeOrdersMigration,
            ],
          },
          catalog: {
            entities: platformCatalogEntities,
            migrations: platformCatalogMigrations,
          },
          shardLister: DirectoryShardLister,
        }),
        PostgresPlatformModule.forRoot(),
        ShardingModule.forRoot({
          routingCache: ValkeyRoutingCache,
          channel: ValkeyShardDirectoryChannel,
          directory: TypeOrmDirectoryStore,
        }),
        CacheModule.forRoot({ store: ValkeyCache, metrics: MetricsPort }),
        RateLimitModule.forRoot({
          limiter: ValkeyRateLimiter,
          degradeLocally: true,
        }),
        MessagingModule.forRoot({
          source: SmokeService.Name,
          consumer: SmokeQueue.Orders,
          topology: SmokeTopology.topology,
          outboxStore: TypeOrmOutboxStore,
          processedStore: TypeOrmProcessedMessageStore,
          publisher: SnsSqsEnvelopePublisher,
          bus: SnsSqsMessageBus,
          relay: true,
          relayScopes: ShardedRelayScopes,
          tenantVerifier: SmokeTenantVerifier,
        }),
        SqsConsumerModule.forRoot({
          topology: SmokeTopology.topology,
          queue: SmokeQueue.Orders,
        }),
        InternalApiModule.forRoot({
          rpcs: SmokeRpcs.all,
          transport: InternalTransportKind.InProcess,
          processedStore: TypeOrmIdempotencyStore,
        }),
        SmokeFailuresModule,
        SmokeTenancyModule,
        SmokeOrdersModule,
      ],
    };
  }
}
