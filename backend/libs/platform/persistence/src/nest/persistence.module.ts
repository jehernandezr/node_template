import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { ConfigModule } from '@platform/config/nest';
import { Clock, TransactionManager } from '@platform/kernel';
import {
  LoggerPort,
  MetricsPort,
  RequestContextStore,
  TenantContext,
} from '@platform/observability';
import { ShardRouter, TenantWriteWaiter } from '@platform/sharding';
import { AcrossShards } from '../across-shards.ts';
import { CatalogDataSource } from '../catalog-data-source.ts';
import { ConfigInstanceEndpointResolver } from '../config-instance-endpoint-resolver.ts';
import {
  DatabaseConfig,
  type DatabaseSettings,
} from '../config/database.config.ts';
import { PersistenceContextProvider } from '../context/persistence-context-provider.ts';
import { RequestPersistenceContextProvider } from '../context/request-persistence-context-provider.ts';
import { EntityManagerProvider } from '../entity-manager-provider.ts';
import { ReplicaRunners } from '../replica-runners.ts';
import { EntityRegistry } from '../entity-registry.ts';
import { DatabaseAuth } from '../model/database-auth.enum.ts';
import { DatabaseKind } from '../model/database-kind.enum.ts';
import { OptimisticWriter } from '../optimistic-writer.ts';
import { PersistenceError } from '../errors/persistence-error.ts';
import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.ts';
import { PasswordDatabaseTokenProvider } from '../password-database-token-provider.ts';
import { PersistenceFeature } from '../persistence-feature.ts';
import { PostgresDataSourceFactory } from '../postgres-data-source-factory.ts';
import { DataSourceFactory } from '../ports/data-source-factory.ts';
import { DatabaseTokenProvider } from '../ports/database-token-provider.ts';
import { InstanceEndpointResolver } from '../ports/instance-endpoint-resolver.ts';
import { ShardLister } from '../ports/shard-lister.ts';
import { RepositoryKit } from '../repository-kit.ts';
import { ShardDataSources } from '../shard-data-sources.ts';
import { ShardResolver } from '../shard-resolver.ts';
import { ShardedMigrationRunner } from '../sharded-migration-runner.ts';
import { TenantFanOut } from '../tenant-fan-out.ts';
import { TenantMaintenanceSession } from '../tenant-maintenance-session.ts';
import { TenantWriteFence } from '../tenant-write-fence.ts';
import { TypeOrmTransactionManager } from '../typeorm-transaction-manager.ts';
import { PersistenceShutdownHook } from './persistence-shutdown.hook.ts';
import { PERSISTENCE_CATALOG_FEATURE } from './persistence.tokens.ts';
import {
  ConfigurableModuleBuilder,
  type ConfigurableModuleAsyncOptions,
} from '@nestjs/common';
import type { EntityClass } from '../metadata/entity-metadata.ts';
import type { DatabaseSetDefinition } from '../model/database-set-definition.ts';
import type { Abstract, Type } from '@nestjs/common';

/**
 * Adapters of `PersistenceModule`. They are passed as a type, not as an instance, and are fixed when composing the
 * module: they are the same in `forRoot` and in `forRootAsync`.
 */
export interface PersistenceModuleExtras {
  /** Required: lists the service shards, for example the directory from `@platform/adapters-postgres`. */
  readonly shardLister?: Type<ShardLister> | Abstract<ShardLister>;
  /** `ConfigInstanceEndpointResolver` by default, which reads `DB_INSTANCES`. */
  readonly endpoints?:
    Type<InstanceEndpointResolver> | Abstract<InstanceEndpointResolver>;
  /**
   * Signs the password of each connection; required with `DB_AUTH=iam`, for example the RDS signer of
   * `@platform/adapters-aws`. Without it, every connection presents `DB_PASSWORD`.
   */
  readonly tokens?:
    Type<DatabaseTokenProvider> | Abstract<DatabaseTokenProvider>;
}

/** Options of `PersistenceModule.forRoot` that can come from the configuration. */
export interface PersistenceModuleOptions {
  /** Entities and migrations of the shard databases (the service's plus `platformShardEntities` and `platformShardMigrations`). */
  readonly shard: DatabaseSetDefinition;
  /** Entities and migrations of the catalog. */
  readonly catalog: DatabaseSetDefinition;
  /**
   * With `true` each write waits for its tenant's relocation gate to open and goes through the
   * `tenant_write_fences` barrier, which the shard must have migrated. `false` by default.
   */
  readonly tenantMoves?: boolean;
  /** Idle milliseconds after which `ShardDataSources` closes a `DataSource`. 300 000 by default. */
  readonly idleTtlMs?: number;
}

/** Module with per-shard data; its repository bases decide the key. */
export interface ShardedFeatureOptions {
  readonly entities: readonly EntityClass[];
}

/** Module with global catalog data. */
export interface CatalogFeatureOptions {
  readonly entities: readonly EntityClass[];
  readonly catalog: true;
}

/** Options of `PersistenceModule.forFeature`. */
export type PersistenceFeatureOptions =
  ShardedFeatureOptions | CatalogFeatureOptions;

/** Options of `PersistenceModule.forRootAsync`, without the adapters. */
export type PersistenceModuleAsyncOptions =
  ConfigurableModuleAsyncOptions<PersistenceModuleOptions>;

export const {
  ConfigurableModuleClass: PersistenceModuleClass,
  MODULE_OPTIONS_TOKEN: PERSISTENCE_OPTIONS,
} = new ConfigurableModuleBuilder<PersistenceModuleOptions>()
  .setClassMethodName('forRoot')
  .build();

const DEFAULT_IDLE_TTL_MS = 300_000;

/**
 * Builds persistence on TypeORM: per-shard and catalog `DataSource`s, routing, single-shard
 * transactions, `EntityManagerProvider`, `AcrossShards`, `TenantFanOut` and `ShardedMigrationRunner`. It is global because it is
 * registered once at the root; each business module declares its key with `forFeature`.
 *
 * Requires in the context: `ConfigModule.forRoot` (`AppConfig`), `ObservabilityModule` (`RequestContextStore`,
 * `LoggerPort`) and `ShardingModule` (`ShardRouter`).
 */
@Module({})
export class PersistenceModule extends PersistenceModuleClass {
  static override forRoot(
    options: PersistenceModuleOptions & PersistenceModuleExtras,
  ): DynamicModule {
    return PersistenceModule.complete(super.forRoot(options), options);
  }

  static override forRootAsync(
    options: PersistenceModuleAsyncOptions & PersistenceModuleExtras,
  ): DynamicModule {
    return PersistenceModule.complete(super.forRootAsync(options), options);
  }

  /**
   * Registers the repositories of a module with its sharding key (`PersistenceFeature` and `RepositoryKit`),
   * or the entities of a module that uses the catalog. The entities are added to those of the `DataSource` when it is created.
   * @param options Repositories, entities and sharding key.
   * @returns The module.
   */
  static forFeature(options: PersistenceFeatureOptions): DynamicModule {
    if ('catalog' in options) {
      return {
        module: PersistenceModule,
        providers: [
          {
            provide: PERSISTENCE_CATALOG_FEATURE,
            useFactory: (registry: EntityRegistry) => {
              registry.register(DatabaseKind.Catalog, options.entities);
              return true;
            },
            inject: [EntityRegistry],
          },
        ],
      };
    }
    const provider: Provider = {
      provide: PersistenceFeature,
      useFactory: (registry: EntityRegistry) => {
        registry.register(DatabaseKind.Shard, options.entities);
        return new PersistenceFeature({ entities: options.entities });
      },
      inject: [EntityRegistry],
    };
    const kit: Provider = {
      provide: RepositoryKit,
      useFactory: (
        feature: PersistenceFeature,
        entities: EntityManagerProvider,
        writer: OptimisticWriter,
        context: PersistenceContextProvider,
      ) => new RepositoryKit(feature, entities, writer, context),
      inject: [
        PersistenceFeature,
        EntityManagerProvider,
        OptimisticWriter,
        PersistenceContextProvider,
      ],
    };
    return {
      module: PersistenceModule,
      providers: [provider, kit],
      exports: [PersistenceFeature, RepositoryKit],
    };
  }

  /** @throws PersistenceError `PersistenceInvalidConfig` when `shardLister` is missing. */
  private static complete(
    base: DynamicModule,
    extras: PersistenceModuleExtras,
  ): DynamicModule {
    if (extras.shardLister === undefined) {
      throw new PersistenceError(
        PersistenceErrorCode.InvalidConfig,
        'PersistenceModule needs the type that lists the shards in `shardLister`',
        { details: { option: 'shardLister' } },
      );
    }
    return {
      ...base,
      global: true,
      imports: [
        ...(base.imports ?? []),
        ConfigModule.forFeature(DatabaseConfig),
      ],
      providers: [
        ...(base.providers ?? []),
        ...PersistenceModule.providersFor(extras),
      ],
      exports: [
        TransactionManager,
        TypeOrmTransactionManager,
        ShardResolver,
        ShardDataSources,
        CatalogDataSource,
        EntityManagerProvider,
        AcrossShards,
        ShardedMigrationRunner,
        PersistenceContextProvider,
        OptimisticWriter,
        EntityRegistry,
        TenantWriteFence,
        TenantMaintenanceSession,
        TenantFanOut,
        DatabaseTokenProvider,
        ShardLister,
        DataSourceFactory,
        InstanceEndpointResolver,
      ],
    };
  }

  /** @throws PersistenceError `PersistenceInvalidConfig` with `DB_AUTH=iam`, which needs a signer in `tokens`. */
  private static passwordTokens(
    settings: DatabaseSettings,
  ): DatabaseTokenProvider {
    if (
      settings.DB_AUTH === DatabaseAuth.Iam ||
      settings.DB_PASSWORD === undefined
    ) {
      throw new PersistenceError(
        PersistenceErrorCode.InvalidConfig,
        'DB_AUTH=iam needs the token signer of the AWS adapter in `tokens`',
        { details: { option: 'tokens' } },
      );
    }
    return new PasswordDatabaseTokenProvider(settings.DB_PASSWORD);
  }

  private static providersFor(extras: PersistenceModuleExtras): Provider[] {
    const settings = DatabaseConfig.token;
    return [
      EntityRegistry,
      OptimisticWriter,
      PersistenceShutdownHook,
      {
        provide: PersistenceContextProvider,
        useFactory: (store: RequestContextStore) =>
          new RequestPersistenceContextProvider(store),
        inject: [RequestContextStore],
      },
      extras.endpoints === undefined
        ? {
            provide: InstanceEndpointResolver,
            useFactory: (databaseSettings: DatabaseSettings) =>
              new ConfigInstanceEndpointResolver(databaseSettings.DB_INSTANCES),
            inject: [settings],
          }
        : { provide: InstanceEndpointResolver, useExisting: extras.endpoints },
      { provide: ShardLister, useExisting: extras.shardLister },
      extras.tokens === undefined
        ? {
            provide: DatabaseTokenProvider,
            useFactory: (databaseSettings: DatabaseSettings) =>
              PersistenceModule.passwordTokens(databaseSettings),
            inject: [settings],
          }
        : { provide: DatabaseTokenProvider, useExisting: extras.tokens },
      {
        provide: DataSourceFactory,
        useFactory: (
          databaseSettings: DatabaseSettings,
          options: PersistenceModuleOptions,
          registry: EntityRegistry,
          tokens: DatabaseTokenProvider,
        ) =>
          new PostgresDataSourceFactory(
            databaseSettings,
            options.shard,
            options.catalog,
            registry,
            tokens,
          ),
        inject: [
          settings,
          PERSISTENCE_OPTIONS,
          EntityRegistry,
          DatabaseTokenProvider,
        ],
      },
      {
        provide: ShardDataSources,
        useFactory: (
          factory: DataSourceFactory,
          endpoints: InstanceEndpointResolver,
          options: PersistenceModuleOptions,
          clock: Clock,
        ) =>
          new ShardDataSources(factory, endpoints, clock, {
            idleTtlMs: options.idleTtlMs ?? DEFAULT_IDLE_TTL_MS,
          }),
        inject: [
          DataSourceFactory,
          InstanceEndpointResolver,
          PERSISTENCE_OPTIONS,
          Clock,
        ],
      },
      {
        provide: CatalogDataSource,
        useFactory: (
          factory: DataSourceFactory,
          endpoints: InstanceEndpointResolver,
          databaseSettings: DatabaseSettings,
        ) => new CatalogDataSource(factory, endpoints, databaseSettings),
        inject: [DataSourceFactory, InstanceEndpointResolver, settings],
      },
      TenantWriteFence,
      {
        provide: TenantFanOut,
        useFactory: (store: RequestContextStore, logger: LoggerPort) =>
          new TenantFanOut(new TenantContext(store), logger),
        inject: [RequestContextStore, LoggerPort],
      },
      {
        provide: TenantMaintenanceSession,
        useFactory: (fence: TenantWriteFence, shards: AcrossShards) =>
          new TenantMaintenanceSession(fence, shards),
        inject: [TenantWriteFence, AcrossShards],
      },
      {
        provide: ShardResolver,
        useFactory: (
          router: ShardRouter,
          sources: ShardDataSources,
          options: PersistenceModuleOptions,
          waiter: TenantWriteWaiter | undefined,
        ) =>
          new ShardResolver(
            router,
            sources,
            options.tenantMoves === true ? waiter : undefined,
          ),
        inject: [
          ShardRouter,
          ShardDataSources,
          PERSISTENCE_OPTIONS,
          { token: TenantWriteWaiter, optional: true },
        ],
      },
      {
        provide: TypeOrmTransactionManager,
        useFactory: (
          resolver: ShardResolver,
          context: PersistenceContextProvider,
          logger: LoggerPort,
          options: PersistenceModuleOptions,
          fence: TenantWriteFence,
        ) =>
          new TypeOrmTransactionManager(
            resolver,
            context,
            logger,
            options.tenantMoves === true ? fence : undefined,
          ),
        inject: [
          ShardResolver,
          PersistenceContextProvider,
          LoggerPort,
          PERSISTENCE_OPTIONS,
          TenantWriteFence,
        ],
      },
      { provide: TransactionManager, useExisting: TypeOrmTransactionManager },
      {
        provide: EntityManagerProvider,
        useFactory: (
          resolver: ShardResolver,
          transactions: TypeOrmTransactionManager,
          logger: LoggerPort,
          metrics: MetricsPort,
        ) =>
          new EntityManagerProvider(
            resolver,
            transactions,
            new ReplicaRunners(metrics, logger),
          ),
        inject: [
          ShardResolver,
          TypeOrmTransactionManager,
          LoggerPort,
          MetricsPort,
        ],
      },
      {
        provide: AcrossShards,
        useFactory: (
          lister: ShardLister,
          sources: ShardDataSources,
          transactions: TransactionManager,
          clock: Clock,
          logger: LoggerPort,
        ) => new AcrossShards(lister, sources, transactions, clock, logger),
        inject: [
          ShardLister,
          ShardDataSources,
          TransactionManager,
          Clock,
          LoggerPort,
        ],
      },
      {
        provide: ShardedMigrationRunner,
        useFactory: (
          lister: ShardLister,
          sources: ShardDataSources,
          catalog: CatalogDataSource,
        ) => new ShardedMigrationRunner(lister, sources, catalog),
        inject: [ShardLister, ShardDataSources, CatalogDataSource],
      },
    ];
  }
}
