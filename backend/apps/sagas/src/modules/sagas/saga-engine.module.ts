import {
  Inject,
  Module,
  type DynamicModule,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
  type Provider,
  type Type,
} from '@nestjs/common';
import {
  CatalogEntityManagers,
  DirectoryShardLister,
  ShardInstanceEntity,
  ShardKeyEntity,
  TypeOrmDirectoryStore,
  TypeOrmKeyRouteStore,
} from '@platform/adapters-postgres';
import { ConfigModule } from '@platform/config/nest';
import { InternalClient, RpcResolver } from '@platform/internal-api';
import {
  Clock,
  DurationMs,
  IdGenerator,
  RandomSource,
  TransactionManager,
} from '@platform/kernel';
import {
  AlarmMetricsPort,
  LoggerPort,
  MetricsPort,
  RequestContextStore,
  TenantContext,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import {
  CatalogDataSource,
  ConfigInstanceEndpointResolver,
  DatabaseAuth,
  DatabaseConfig,
  DatabaseTokenProvider,
  EntityRegistry,
  KeyedDatabaseSet,
  PasswordDatabaseTokenProvider,
  PersistenceContextProvider,
  PersistenceError,
  PersistenceErrorCode,
  PostgresDataSourceFactory,
  ReplicaRunners,
  ShardDataSources,
  ShardLister,
  type DatabaseSettings,
} from '@platform/persistence';
import { FailureClassifier, RpcOutcomeFactory } from '@platform/primitives';
import { SagaDirectoryEntity } from './adapters/entities/saga-directory.entity.ts';
import { SagaInstanceEntity } from './adapters/entities/saga-instance.entity.ts';
import { SagaStepLogEntity } from './adapters/entities/saga-step-log.entity.ts';
import { InternalClientInvoker } from './adapters/internal-client-invoker.ts';
import { SagaInstanceMapper } from './adapters/saga-instance.mapper.ts';
import { SagaLogConnection } from './adapters/saga-log-connection.enum.ts';
import { SagaStepLogMapper } from './adapters/saga-step-log.mapper.ts';
import { TypeOrmSagaStore } from './adapters/typeorm-saga-store.ts';
import { RpcInvoker } from './application/rpc-invoker.ts';
import { SagaDefinitions } from './application/saga-definitions.ts';
import { SagaManager } from './application/saga-manager.ts';
import { SagaRecoveryJob } from './application/saga-recovery-job.ts';
import { SagaSettings } from './application/saga-settings.ts';
import { SagaStore } from './application/saga-store.ts';
import type { Saga } from './application/saga.ts';
import { SagaLogConfig, type SagaLogSettings } from './saga-log.config.ts';

/** What `SagaEngineModule.forRoot` takes. */
export interface SagaEngineOptions {
  /** The sagas this service owns and runs. */
  readonly sagas: readonly Type<Saga<never>>[];
  /** Whether the saga log is this service's own database set or the one `SAGA_LOG_DB_*` names. */
  readonly log: SagaLogConnection;
}

/**
 * The saga orchestrator a service imports to run its own sagas: `SagaManager` over the saga log, which it reaches
 * directly, the participants called through the internal client, and `SagaRecoveryJob`, which resumes this service's
 * sagas whose lease expired or whose retry is due. It registers and seals the sagas at bootstrap, so an invalid saga
 * brings down the startup, and closes its own connections to the saga log on shutdown.
 */
@Module({})
export class SagaEngineModule
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  /**
   * How long the service that owns a saga has to pick it up again before the sagas service, which owns the saga log,
   * finishes it from the log: well past a lease (30 s) and a suspension backoff, so it only takes sagas their owner
   * has stopped running.
   */
  static readonly ABANDONED_AFTER_MS = DurationMs.Minute * 5;

  /** Idle time after which a connection of a saga log shard opened by this module is closed. */
  private static readonly IDLE_TTL_MS = 300_000;

  constructor(
    private readonly manager: SagaManager,
    private readonly definitions: SagaDefinitions,
    @Inject(KeyedDatabaseSet) private readonly database: KeyedDatabaseSet,
    @Inject(SagaEngineModule.OWNS_CONNECTIONS)
    private readonly ownsConnections: boolean,
  ) {}

  /** Token of whether the module opened its own connections to the saga log. */
  static readonly OWNS_CONNECTIONS = Symbol('saga-engine.owns-connections');

  /**
   * The engine with the sagas of a service.
   * @param options Its sagas and how it reaches the saga log.
   * @returns The module.
   */
  static forRoot(options: SagaEngineOptions): DynamicModule {
    const configured = options.log === SagaLogConnection.Configured;
    return {
      module: SagaEngineModule,
      imports: configured
        ? [
            ConfigModule.forFeature(SagaLogConfig),
            ConfigModule.forFeature(DatabaseConfig),
          ]
        : [],
      providers: [
        ...options.sagas,
        {
          provide: SagaDefinitions,
          useFactory: (...sagas: Saga<never>[]) => new SagaDefinitions(sagas),
          inject: [...options.sagas],
        },
        { provide: SagaEngineModule.OWNS_CONNECTIONS, useValue: configured },
        configured
          ? SagaEngineModule.configuredDatabase()
          : SagaEngineModule.ownDatabase(),
        SagaInstanceMapper,
        SagaStepLogMapper,
        ...SagaEngineModule.engine(
          configured ? null : SagaEngineModule.ABANDONED_AFTER_MS,
        ),
      ],
      exports: [SagaManager, SagaStore, SagaSettings],
    };
  }

  /** Registers the service's sagas and compiles and validates them. */
  onApplicationBootstrap(): void {
    this.manager.register(...this.definitions.sagas);
    this.manager.seal();
  }

  /** Closes the connections to the saga log this module opened. */
  async onApplicationShutdown(): Promise<void> {
    if (this.ownsConnections) {
      await this.database.close();
    }
  }

  /** The saga log over the service's own database set: the `sagas` service. */
  private static ownDatabase(): Provider {
    return {
      provide: KeyedDatabaseSet,
      useFactory: (
        shards: ShardDataSources,
        catalog: CatalogDataSource,
        lister: ShardLister,
        clock: Clock,
        logger: LoggerPort,
      ) =>
        new KeyedDatabaseSet({
          shards,
          catalog,
          lister,
          routes: new TypeOrmKeyRouteStore(catalog),
          clock,
          logger,
        }),
      inject: [
        ShardDataSources,
        CatalogDataSource,
        ShardLister,
        Clock,
        LoggerPort,
      ],
    };
  }

  /** The saga log of the `sagas` service, reached with `SAGA_LOG_DB_*` and the service's own `DB_*` settings. */
  private static configuredDatabase(): Provider {
    return {
      provide: KeyedDatabaseSet,
      useFactory: (
        log: SagaLogSettings,
        own: DatabaseSettings,
        tokens: DatabaseTokenProvider,
        clock: Clock,
        metrics: MetricsPort,
        logger: LoggerPort,
      ) => {
        const settings: DatabaseSettings = {
          ...own,
          DB_USER: log.SAGA_LOG_DB_USER,
          DB_READER_USER: log.SAGA_LOG_DB_READER_USER,
          DB_PASSWORD: log.SAGA_LOG_DB_PASSWORD,
          DB_CATALOG_NAME: log.SAGA_LOG_DB_CATALOG_NAME,
          DB_CATALOG_INSTANCE: log.SAGA_LOG_DB_CATALOG_INSTANCE,
          DB_INSTANCES: log.SAGA_LOG_DB_INSTANCES ?? own.DB_INSTANCES,
        };
        const factory = new PostgresDataSourceFactory(
          settings,
          { entities: [SagaInstanceEntity, SagaStepLogEntity], migrations: [] },
          {
            entities: [
              SagaDirectoryEntity,
              ShardInstanceEntity,
              ShardKeyEntity,
            ],
            migrations: [],
          },
          new EntityRegistry(),
          SagaEngineModule.tokensFor(settings, tokens),
        );
        const endpoints = new ConfigInstanceEndpointResolver(
          settings.DB_INSTANCES,
        );
        const catalog = new CatalogDataSource(factory, endpoints, settings);
        return new KeyedDatabaseSet({
          shards: new ShardDataSources(factory, endpoints, clock, {
            idleTtlMs: SagaEngineModule.IDLE_TTL_MS,
          }),
          catalog,
          routes: new TypeOrmKeyRouteStore(catalog),
          lister: new DirectoryShardLister(
            new TypeOrmDirectoryStore(
              new CatalogEntityManagers(
                catalog,
                new ReplicaRunners(metrics, logger),
              ),
              clock,
            ),
          ),
          clock,
          logger,
        });
      },
      inject: [
        SagaLogConfig.token,
        DatabaseConfig.token,
        DatabaseTokenProvider,
        Clock,
        MetricsPort,
        LoggerPort,
      ],
    };
  }

  /**
   * IAM signs a token for whatever user connects, so the service's own signer serves; a password is the saga log's.
   * @throws PersistenceError `PersistenceInvalidConfig` with `DB_AUTH=password` and no `SAGA_LOG_DB_PASSWORD`.
   */
  private static tokensFor(
    settings: DatabaseSettings,
    own: DatabaseTokenProvider,
  ): DatabaseTokenProvider {
    if (settings.DB_AUTH === DatabaseAuth.Password) {
      if (settings.DB_PASSWORD === undefined) {
        throw new PersistenceError(
          PersistenceErrorCode.InvalidConfig,
          'SAGA_LOG_DB_PASSWORD is required with DB_AUTH=password',
          { details: { option: 'SAGA_LOG_DB_PASSWORD' } },
        );
      }
      return new PasswordDatabaseTokenProvider(settings.DB_PASSWORD);
    }
    return own;
  }

  private static engine(abandonedAfterMs: number | null): Provider[] {
    return [
      {
        provide: SagaStore,
        useFactory: (
          database: KeyedDatabaseSet,
          context: PersistenceContextProvider,
          instances: SagaInstanceMapper,
          steps: SagaStepLogMapper,
          requests: RequestContextStore,
        ) =>
          new TypeOrmSagaStore({
            database,
            context,
            instances,
            steps,
            tenants: new TenantContext(requests),
          }),
        inject: [
          KeyedDatabaseSet,
          PersistenceContextProvider,
          SagaInstanceMapper,
          SagaStepLogMapper,
          RequestContextStore,
        ],
      },
      {
        provide: RpcInvoker,
        useFactory: (client: InternalClient) =>
          new InternalClientInvoker(client),
        inject: [InternalClient],
      },
      {
        provide: SagaSettings,
        useFactory: (random: RandomSource, ids: IdGenerator) =>
          new SagaSettings({ owner: ids.next().toString() }, random),
        inject: [RandomSource, IdGenerator],
      },
      {
        provide: SagaManager,
        useFactory: (
          store: SagaStore,
          invoker: RpcInvoker,
          settings: SagaSettings,
          clock: Clock,
          ids: IdGenerator,
          tracing: Tracing,
          restorer: TraceContextRestorer,
          failures: FailureClassifier,
          requestContext: RequestContextStore,
          transactions: TransactionManager,
          alarms?: AlarmMetricsPort,
          logger?: LoggerPort,
        ) =>
          new SagaManager({
            store,
            invoker,
            settings,
            clock,
            ids,
            tracing,
            restorer,
            resolver: new RpcResolver(),
            outcomes: new RpcOutcomeFactory(failures),
            ...(invoker.contracts === null
              ? {}
              : { contracts: invoker.contracts }),
            requestContext,
            tenants: new TenantContext(requestContext),
            transactions,
            ...(alarms === undefined ? {} : { alarms }),
            ...(logger === undefined ? {} : { logger }),
          }),
        inject: [
          SagaStore,
          RpcInvoker,
          SagaSettings,
          Clock,
          IdGenerator,
          Tracing,
          TraceContextRestorer,
          FailureClassifier,
          RequestContextStore,
          TransactionManager,
          { token: AlarmMetricsPort, optional: true },
          { token: LoggerPort, optional: true },
        ],
      },
      {
        provide: SagaRecoveryJob,
        useFactory: (
          sagas: SagaManager,
          store: SagaStore,
          settings: SagaSettings,
          clock: Clock,
          logger?: LoggerPort,
        ) =>
          new SagaRecoveryJob({
            sagas,
            store,
            settings,
            clock,
            ...(abandonedAfterMs === null ? {} : { abandonedAfterMs }),
            ...(logger === undefined ? {} : { logger }),
          }),
        inject: [
          SagaManager,
          SagaStore,
          SagaSettings,
          Clock,
          { token: LoggerPort, optional: true },
        ],
      },
    ];
  }
}
