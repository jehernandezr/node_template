import { Module } from '@nestjs/common';
import { Clock } from '@platform/kernel';
import { PersistenceModule } from '@platform/persistence/nest';
import { SagaInstanceEntity } from './adapters/entities/saga-instance.entity.ts';
import { SagaStepLogEntity } from './adapters/entities/saga-step-log.entity.ts';
import { SagaLogConnection } from './adapters/saga-log-connection.enum.ts';
import { InterveneSagaUseCase } from './application/intervene-saga.use-case.ts';
import { ListUnsettledSagasUseCase } from './application/list-unsettled-sagas.use-case.ts';
import { ReadSagaUseCase } from './application/read-saga.use-case.ts';
import { SagaRetentionJob } from './application/saga-retention-job.ts';
import { SagaSettings } from './application/saga-settings.ts';
import { SagaStore } from './application/saga-store.ts';
import { SagasController } from './handlers/sagas.controller.ts';
import { SagasInternalHandler } from './handlers/sagas.internal.ts';
import { SagaEngineModule } from './saga-engine.module.ts';

/**
 * The saga log of the region, which this service owns: the engine over its own database set, the retention job that
 * purges finished sagas, the status route and the lookup and list-unsettled RPCs. It runs no saga of its own: each
 * service runs its sagas with `SagaEngineModule`. `SchedulingModule` discovers the retention job.
 */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [SagaInstanceEntity, SagaStepLogEntity],
    }),
    SagaEngineModule.forRoot({ sagas: [], log: SagaLogConnection.Own }),
  ],
  controllers: [SagasController],
  providers: [
    {
      provide: SagaRetentionJob,
      useFactory: (store: SagaStore, settings: SagaSettings, clock: Clock) =>
        new SagaRetentionJob(store, settings, clock),
      inject: [SagaStore, SagaSettings, Clock],
    },
    ReadSagaUseCase,
    ListUnsettledSagasUseCase,
    InterveneSagaUseCase,
    SagasInternalHandler,
  ],
})
export class SagasModule {}
