import { Module } from '@nestjs/common';
import { SagaModule } from '@platform/saga/nest';
import { ReadSagaUseCase } from './application/read-saga.use-case.ts';
import { DeleteAccountSaga } from './application/sagas/delete-account/delete-account.saga.ts';
import { MoveTenantSaga } from './application/sagas/move-tenant/move-tenant.saga.ts';
import { TenantOnboardingSaga } from './application/sagas/tenant-onboarding/tenant-onboarding.saga.ts';
import { StartSagaUseCase } from './application/start-saga.use-case.ts';
import { SagasConsumer } from './handlers/sagas.consumer.ts';
import { SagasController } from './handlers/sagas.controller.ts';
import { SagasInternalHandler } from './handlers/sagas.internal.ts';

/** Every saga of the platform: their definitions, the start a service asks for, the status route and the lookup call. */
@Module({
  imports: [
    SagaModule.forFeature([
      TenantOnboardingSaga,
      DeleteAccountSaga,
      MoveTenantSaga,
    ]),
  ],
  controllers: [SagasController],
  providers: [
    StartSagaUseCase,
    ReadSagaUseCase,
    SagasConsumer,
    SagasInternalHandler,
  ],
})
export class SagasModule {}
