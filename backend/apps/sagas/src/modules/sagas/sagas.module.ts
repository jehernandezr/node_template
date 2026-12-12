import { Module, type OnApplicationBootstrap } from '@nestjs/common';
import { CallResolver, InternalClient } from '@platform/internal-api';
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
  AcrossShards,
  CatalogDataSource,
  EntityManagerProvider,
  PersistenceContextProvider,
  TenantMaintenanceSession,
} from '@platform/persistence';
import { PersistenceModule } from '@platform/persistence/nest';
import { CallOutcomeFactory, FailureClassifier } from '@platform/primitives';
import { SagasSettings } from '../../sagas.settings.ts';
import { InternalClientInvoker } from './adapters/internal-client-invoker.ts';
import { SagaInstanceEntity } from './adapters/entities/saga-instance.entity.ts';
import { SagaStepLogEntity } from './adapters/entities/saga-step-log.entity.ts';
import { SagaInstanceMapper } from './adapters/saga-instance.mapper.ts';
import { SagaStepLogMapper } from './adapters/saga-step-log.mapper.ts';
import { TypeOrmSagaDirectory } from './adapters/typeorm-saga-directory.ts';
import { TypeOrmSagaStore } from './adapters/typeorm-saga-store.ts';
import { CallInvoker } from './application/call-invoker.ts';
import { ListUnsettledSagasUseCase } from './application/list-unsettled-sagas.use-case.ts';
import { ReadSagaUseCase } from './application/read-saga.use-case.ts';
import { SagaDirectory } from './application/saga-directory.ts';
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
 * The saga engine and every saga of the platform. `SagaManager` runs the sagas on the log in the shard of the
 * region's platform tenant (`SAGAS_HOME_TENANT_ID`), calls the participants through the internal client and is sealed
 * at bootstrap, so an invalid saga brings down the startup. `SchedulingModule` discovers the recovery and retention
 * jobs. The handlers serve the start command, the status route and the lookup and list-unsettled calls.
 */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [SagaInstanceEntity, SagaStepLogEntity],
    }),
  ],
  controllers: [SagasController],
  providers: [
    SagasSettings,
    SagaInstanceMapper,
    SagaStepLogMapper,
    TenantOnboardingSaga,
    DeleteAccountSaga,
    MoveTenantSaga,
    {
      provide: SagaStore,
      useFactory: (
        settings: SagasSettings,
        provider: EntityManagerProvider,
        context: PersistenceContextProvider,
        acrossShards: AcrossShards,
        maintenance: TenantMaintenanceSession,
        instances: SagaInstanceMapper,
        steps: SagaStepLogMapper,
        requests: RequestContextStore,
        logger?: LoggerPort,
      ) =>
        new TypeOrmSagaStore({
          provider,
          context,
          acrossShards,
          maintenance,
          instances,
          steps,
          tenants: new TenantContext(requests),
          homeTenantId: settings.values.SAGAS_HOME_TENANT_ID,
          ...(logger === undefined ? {} : { logger }),
        }),
      inject: [
        SagasSettings,
        EntityManagerProvider,
        PersistenceContextProvider,
        AcrossShards,
        TenantMaintenanceSession,
        SagaInstanceMapper,
        SagaStepLogMapper,
        RequestContextStore,
        { token: LoggerPort, optional: true },
      ],
    },
    {
      provide: SagaDirectory,
      useFactory: (catalog: CatalogDataSource) =>
        new TypeOrmSagaDirectory(catalog),
      inject: [CatalogDataSource],
    },
    {
      provide: CallInvoker,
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
        invoker: CallInvoker,
        settings: SagaSettings,
        clock: Clock,
        ids: IdGenerator,
        tracing: Tracing,
        restorer: TraceContextRestorer,
        failures: FailureClassifier,
        directory: SagaDirectory,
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
          resolver: new CallResolver(),
          outcomes: new CallOutcomeFactory(failures),
          ...(invoker.contracts === null
            ? {}
            : { contracts: invoker.contracts }),
          directory,
          requestContext,
          tenants: new TenantContext(requestContext),
          transactions,
          ...(alarms === undefined ? {} : { alarms }),
          ...(logger === undefined ? {} : { logger }),
        }),
      inject: [
        SagaStore,
        CallInvoker,
        SagaSettings,
        Clock,
        IdGenerator,
        Tracing,
        TraceContextRestorer,
        FailureClassifier,
        SagaDirectory,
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
