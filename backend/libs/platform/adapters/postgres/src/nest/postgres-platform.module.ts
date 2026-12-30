import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { Clock, IdempotencyStore, IdGenerator } from '@platform/kernel';
import type { ProcessedMessage } from '@platform/messaging';
import { LoggerPort, MetricsPort } from '@platform/observability';
import { ReconciliationExceptions } from '@platform/reconciliation';
import {
  AcrossShards,
  CatalogDataSource,
  EntityManagerProvider,
  PersistenceContextProvider,
  ReplicaRunners,
  TenantMaintenanceSession,
  TypeOrmTransactionManager,
  UserErasureCycle,
  UserErasures,
} from '@platform/persistence';
import { CatalogClaimManagers } from '../database/catalog-claim-managers.ts';
import { CatalogEntityManagers } from '../database/catalog-entity-managers.ts';
import { PlatformEntityManagers } from '../database/platform-entity-managers.ts';
import { ShardBinding } from '../database/shard-binding.ts';
import { DirectoryShardLister } from '../directory/directory-shard-lister.ts';
import { IdempotencyKeyEntity } from '../entities/idempotency-key.entity.ts';
import { ProcessedMessageEntity } from '../entities/processed-message.entity.ts';
import { ShardedRelayScopes } from '../relay/sharded-relay-scopes.ts';
import { CatalogIdempotencyStore } from '../stores/catalog-idempotency-store.ts';
import { TypeOrmJobRunLog } from '../stores/typeorm-job-run-log.ts';
import { TypeOrmLongJobs } from '../stores/typeorm-long-jobs.ts';
import { TypeOrmReconciliationExceptions } from '../stores/typeorm-reconciliation-exceptions.ts';
import { TypeOrmOneOffJobs } from '../stores/typeorm-one-off-jobs.ts';
import { TypeOrmFlagRules } from '../stores/typeorm-flag-rules.ts';
import { ClaimTable } from '../stores/claim-table.ts';
import { OutboxClaimQuery } from '../stores/outbox-claim-query.ts';
import { TypeOrmDirectoryStore } from '../stores/typeorm-directory-store.ts';
import { TypeOrmIdempotencyStore } from '../stores/typeorm-idempotency-store.ts';
import { IdempotencyKeyRetentionJob } from '../jobs/idempotency-key-retention-job.ts';
import { TypeOrmOutboxStore } from '../stores/typeorm-outbox-store.ts';
import { TypeOrmProcessedMessageStore } from '../stores/typeorm-processed-message-store.ts';
import { TypeOrmUserErasures } from '../stores/typeorm-user-erasures.ts';
import {
  ConfigurableModuleBuilder,
  type ConfigurableModuleAsyncOptions,
} from '@nestjs/common';
import type { ShardedRelayScopesOptions } from '../model/sharded-relay-scopes-options.ts';

/** Options of `PostgresPlatformModule.forRoot`. */
export interface PostgresPlatformModuleOptions {
  /** Reads the directory from the catalog primary. See `TypeOrmDirectoryStoreOptions`. */
  readonly directoryReadPrimary?: boolean;
  /** Settings of `ShardedRelayScopes`. */
  readonly relay?: ShardedRelayScopesOptions;
}

/** Options of `PostgresPlatformModule.forRootAsync`. */
export type PostgresPlatformModuleAsyncOptions =
  ConfigurableModuleAsyncOptions<PostgresPlatformModuleOptions>;

export const {
  ConfigurableModuleClass: PostgresPlatformModuleClass,
  MODULE_OPTIONS_TOKEN: POSTGRES_PLATFORM_OPTIONS,
} = new ConfigurableModuleBuilder<PostgresPlatformModuleOptions>()
  .setClassMethodName('forRoot')
  .build();

/**
 * Registers the platform tables on TypeORM: `TypeOrmOutboxStore`, `TypeOrmProcessedMessageStore`,
 * `TypeOrmIdempotencyStore`, `CatalogIdempotencyStore`, `TypeOrmDirectoryStore`, `DirectoryShardLister`, `ShardedRelayScopes`, `UserErasures`, `UserErasureCycle`, `TypeOrmJobRunLog`, `TypeOrmOneOffJobs`, `TypeOrmLongJobs`, `TypeOrmReconciliationExceptions` and `TypeOrmFlagRules`, with the wiring
 * of `PlatformEntityManagers`. It is global and exports each class: the service passes its type to `MessagingModule`
 * (`outboxStore`, `processedStore`, `relayScopes`), to `ShardingModule` (directory) and to `PersistenceModule`
 * (`shardLister: DirectoryShardLister`). Requires `PersistenceModule` and `ShardingModule`.
 *
 * The app adds the entities and migrations of these tables to its `DataSource` with `platformShardEntities`,
 * `platformShardMigrations`, `platformCatalogEntities` and `platformCatalogMigrations`. `forRootAsync` builds the
 * options with a factory, for example from `AppConfig`.
 */
@Module({})
export class PostgresPlatformModule extends PostgresPlatformModuleClass {
  static override forRoot(
    options: PostgresPlatformModuleOptions = {},
  ): DynamicModule {
    return PostgresPlatformModule.complete(super.forRoot(options));
  }

  static override forRootAsync(
    options: PostgresPlatformModuleAsyncOptions,
  ): DynamicModule {
    return PostgresPlatformModule.complete(super.forRootAsync(options));
  }

  private static complete(base: DynamicModule): DynamicModule {
    return {
      ...base,
      global: true,
      providers: [
        ...(base.providers ?? []),
        ...PostgresPlatformModule.providers(),
      ],
      exports: [
        PlatformEntityManagers,
        ShardBinding,
        TypeOrmOutboxStore,
        TypeOrmProcessedMessageStore,
        TypeOrmIdempotencyStore,
        CatalogIdempotencyStore,
        IdempotencyStore,
        TypeOrmDirectoryStore,
        DirectoryShardLister,
        ShardedRelayScopes,
        UserErasures,
        UserErasureCycle,
        TypeOrmJobRunLog,
        TypeOrmOneOffJobs,
        TypeOrmLongJobs,
        TypeOrmReconciliationExceptions,
        ReconciliationExceptions,
        TypeOrmFlagRules,
      ],
    };
  }

  private static providers(): Provider[] {
    return [
      ShardBinding,
      {
        provide: TypeOrmJobRunLog,
        useFactory: (catalog: CatalogEntityManagers, clock: Clock) =>
          new TypeOrmJobRunLog(catalog, clock),
        inject: [CatalogEntityManagers, Clock],
      },
      {
        provide: TypeOrmOneOffJobs,
        useFactory: (catalog: CatalogEntityManagers, ids: IdGenerator) =>
          new TypeOrmOneOffJobs(catalog, ids),
        inject: [CatalogEntityManagers, IdGenerator],
      },
      {
        provide: TypeOrmLongJobs,
        useFactory: (catalog: CatalogEntityManagers, ids: IdGenerator) =>
          new TypeOrmLongJobs(catalog, ids),
        inject: [CatalogEntityManagers, IdGenerator],
      },
      {
        provide: TypeOrmReconciliationExceptions,
        useFactory: (catalog: CatalogEntityManagers, ids: IdGenerator) =>
          new TypeOrmReconciliationExceptions(catalog, ids),
        inject: [CatalogEntityManagers, IdGenerator],
      },
      {
        provide: ReconciliationExceptions,
        useExisting: TypeOrmReconciliationExceptions,
      },
      {
        provide: TypeOrmFlagRules,
        useFactory: (catalog: CatalogEntityManagers, clock: Clock) =>
          new TypeOrmFlagRules(catalog, clock),
        inject: [CatalogEntityManagers, Clock],
      },
      {
        provide: UserErasures,
        useFactory: (
          shards: AcrossShards,
          maintenance: TenantMaintenanceSession,
          managers: EntityManagerProvider,
        ) => new TypeOrmUserErasures(shards, maintenance, managers),
        inject: [AcrossShards, TenantMaintenanceSession, EntityManagerProvider],
      },
      {
        provide: UserErasureCycle,
        useFactory: (
          erasures: UserErasures,
          clock: Clock,
          logger: LoggerPort,
        ) => new UserErasureCycle(erasures, clock, logger),
        inject: [UserErasures, Clock, LoggerPort],
      },
      {
        provide: PlatformEntityManagers,
        useFactory: (
          provider: EntityManagerProvider,
          transactions: TypeOrmTransactionManager,
          binding: ShardBinding,
          acrossShards: AcrossShards,
          context: PersistenceContextProvider,
        ) =>
          new PlatformEntityManagers(
            provider,
            transactions,
            binding,
            acrossShards,
            context,
          ),
        inject: [
          EntityManagerProvider,
          TypeOrmTransactionManager,
          ShardBinding,
          AcrossShards,
          PersistenceContextProvider,
        ],
      },
      {
        provide: CatalogEntityManagers,
        useFactory: (
          catalog: CatalogDataSource,
          logger: LoggerPort,
          metrics: MetricsPort,
        ) =>
          new CatalogEntityManagers(
            catalog,
            new ReplicaRunners(metrics, logger),
          ),
        inject: [CatalogDataSource, LoggerPort, MetricsPort],
      },
      {
        provide: TypeOrmOutboxStore,
        useFactory: (managers: PlatformEntityManagers, clock: Clock) =>
          new TypeOrmOutboxStore(managers, clock, new OutboxClaimQuery(clock)),
        inject: [PlatformEntityManagers, Clock],
      },
      {
        provide: TypeOrmProcessedMessageStore,
        useFactory: (
          managers: PlatformEntityManagers,
          ids: IdGenerator,
          clock: Clock,
        ) =>
          new TypeOrmProcessedMessageStore(
            new ClaimTable<ProcessedMessage>(
              ProcessedMessageEntity,
              managers,
              ids,
              clock,
              { tenantColumn: true },
            ),
          ),
        inject: [PlatformEntityManagers, IdGenerator, Clock],
      },
      {
        provide: TypeOrmIdempotencyStore,
        useFactory: (
          managers: PlatformEntityManagers,
          ids: IdGenerator,
          clock: Clock,
        ) =>
          new TypeOrmIdempotencyStore(
            new ClaimTable(IdempotencyKeyEntity, managers, ids, clock, {
              tenantColumn: true,
            }),
          ),
        inject: [PlatformEntityManagers, IdGenerator, Clock],
      },
      {
        provide: CatalogIdempotencyStore,
        useFactory: (
          catalog: CatalogEntityManagers,
          ids: IdGenerator,
          clock: Clock,
        ) =>
          new CatalogIdempotencyStore(
            new ClaimTable(
              IdempotencyKeyEntity,
              new CatalogClaimManagers(catalog),
              ids,
              clock,
              { tenantColumn: true },
            ),
          ),
        inject: [CatalogEntityManagers, IdGenerator, Clock],
      },
      { provide: IdempotencyStore, useExisting: TypeOrmIdempotencyStore },
      {
        provide: IdempotencyKeyRetentionJob,
        useFactory: (store: TypeOrmIdempotencyStore, clock: Clock) =>
          new IdempotencyKeyRetentionJob(store, clock),
        inject: [TypeOrmIdempotencyStore, Clock],
      },
      {
        provide: TypeOrmDirectoryStore,
        useFactory: (
          options: PostgresPlatformModuleOptions,
          catalog: CatalogEntityManagers,
          clock: Clock,
        ) =>
          new TypeOrmDirectoryStore(catalog, clock, {
            ...(options.directoryReadPrimary === undefined
              ? {}
              : { readPrimary: options.directoryReadPrimary }),
          }),
        inject: [POSTGRES_PLATFORM_OPTIONS, CatalogEntityManagers, Clock],
      },
      {
        provide: DirectoryShardLister,
        useFactory: (directory: TypeOrmDirectoryStore) =>
          new DirectoryShardLister(directory),
        inject: [TypeOrmDirectoryStore],
      },
      {
        provide: ShardedRelayScopes,
        useFactory: (
          options: PostgresPlatformModuleOptions,
          acrossShards: AcrossShards,
          binding: ShardBinding,
        ) => new ShardedRelayScopes(acrossShards, binding, options.relay ?? {}),
        inject: [POSTGRES_PLATFORM_OPTIONS, AcrossShards, ShardBinding],
      },
    ];
  }
}
