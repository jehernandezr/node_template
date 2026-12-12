import { Module, type OnApplicationBootstrap } from '@nestjs/common';
import { RpcResolver, InternalClient } from '@platform/internal-api';
import {
  Clock,
  IdGenerator,
  RandomSource,
  TransactionManager,
} from '@platform/kernel';
import {
  AlarmMetricsPort,
  LoggerPort,
  RequestContextStore,
  TenantContext,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import {
  CatalogDataSource,
  PersistenceContextProvider,
  ShardDataSources,
  ShardLister,
} from '@platform/persistence';
import { PersistenceModule } from '@platform/persistence/nest';
import { RpcOutcomeFactory, FailureClassifier } from '@platform/primitives';
import { InternalClientInvoker } from './adapters/internal-client-invoker.ts';
import { SagaInstanceEntity } from './adapters/entities/saga-instance.entity.ts';
import { SagaStepLogEntity } from './adapters/entities/saga-step-log.entity.ts';
import { SagaInstanceMapper } from './adapters/saga-instance.mapper.ts';
import { SagaStepLogMapper } from './adapters/saga-step-log.mapper.ts';
import { SagaLogDatabase } from './adapters/saga-log-database.ts';
import { TypeOrmSagaStore } from './adapters/typeorm-saga-store.ts';
import { RpcInvoker } from './application/rpc-invoker.ts';
import { ListUnsettledSagasUseCase } from './application/list-unsettled-sagas.use-case.ts';
import { ReadSagaUseCase } from './application/read-saga.use-case.ts';
import { SagaManager } from './application/saga-manager.ts';
import { SagaRecoveryJob } from './application/saga-recovery-job.ts';
import { SagaRetentionJob } from './application/saga-retention-job.ts';
import { SagaSettings } from './application/saga-settings.ts';
import { SagaStore } from './application/saga-store.ts';
import { DeleteAccountSaga } from './application/sagas/delete-account/delete-account.saga.ts';
import { MoveTenantSaga } from './application/sagas/move-tenant/move-tenant.saga.ts';
import { TenantOnboardingSaga } from './application/sagas/tenant-onboarding/tenant-onboarding.saga.ts';
import { StartSagaUseCase } from './application/start-saga.use-case.ts';
import { SagasConsumer } from './handlers/sagas.consumer.ts';
import { SagasController } from './handlers/sagas.controller.ts';
import { SagasInternalHandler } from './handlers/sagas.internal.ts';

/**
 * The saga engine and every saga of the platform. `SagaManager` runs the sagas on the saga log, which is this
 * service's own database set and spreads the sagas over its shards by id, calls the participants through the internal
 * client and is sealed
 * at bootstrap, so an invalid saga brings down the startup. `SchedulingModule` discovers the recovery and retention
 * jobs. The handlers serve the start command, the status route and the lookup and list-unsettled RPCs.
 */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [SagaInstanceEntity, SagaStepLogEntity],
    }),
  ],
  controllers: [SagasController],
  providers: [
    SagaInstanceMapper,
    SagaStepLogMapper,
    TenantOnboardingSaga,
    DeleteAccountSaga,
    MoveTenantSaga,
    {
      provide: SagaLogDatabase,
      useFactory: (
        shards: ShardDataSources,
        catalog: CatalogDataSource,
        lister: ShardLister,
        clock: Clock,
      ) => new SagaLogDatabase({ shards, catalog, lister, clock }),
      inject: [ShardDataSources, CatalogDataSource, ShardLister, Clock],
    },
    {
      provide: SagaStore,
      useFactory: (
        database: SagaLogDatabase,
        context: PersistenceContextProvider,
        instances: SagaInstanceMapper,
        steps: SagaStepLogMapper,
        requests: RequestContextStore,
        logger?: LoggerPort,
      ) =>
        new TypeOrmSagaStore({
          database,
          context,
          instances,
          steps,
          tenants: new TenantContext(requests),
          ...(logger === undefined ? {} : { logger }),
        }),
      inject: [
        SagaLogDatabase,
        PersistenceContextProvider,
        SagaInstanceMapper,
        SagaStepLogMapper,
        RequestContextStore,
        { token: LoggerPort, optional: true },
      ],
    },
    {
      provide: RpcInvoker,
      useFactory: (client: InternalClient) => new InternalClientInvoker(client),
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
    {
      provide: SagaRetentionJob,
      useFactory: (store: SagaStore, settings: SagaSettings, clock: Clock) =>
        new SagaRetentionJob(store, settings, clock),
      inject: [SagaStore, SagaSettings, Clock],
    },
    StartSagaUseCase,
    ReadSagaUseCase,
    ListUnsettledSagasUseCase,
    SagasConsumer,
    SagasInternalHandler,
  ],
  exports: [SagaManager, SagaStore, SagaRecoveryJob, SagaRetentionJob],
})
export class SagasModule implements OnApplicationBootstrap {
  constructor(
    private readonly sagas: SagaManager,
    private readonly onboarding: TenantOnboardingSaga,
    private readonly deleteAccount: DeleteAccountSaga,
    private readonly moveTenant: MoveTenantSaga,
  ) {}

  /** Registers every saga and compiles and validates them. */
  onApplicationBootstrap(): void {
    this.sagas.register(this.onboarding, this.deleteAccount, this.moveTenant);
    this.sagas.seal();
  }
}
