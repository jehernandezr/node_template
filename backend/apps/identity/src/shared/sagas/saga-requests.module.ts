import { Module } from '@nestjs/common';
import { SagaLogConnection } from '@apps/sagas/engine';
import { SagaEngineModule } from '@apps/sagas/engine/nest';
import { DeleteAccountSaga } from './delete-account/delete-account.saga.ts';
import { DeleteTenantSaga } from './delete-tenant/delete-tenant.saga.ts';
import { EngineSagaRequests } from './engine-saga-requests.ts';
import { MoveTenantSaga } from './move-tenant/move-tenant.saga.ts';
import { SagaRequests } from './saga-requests.ts';
import { TenantOnboardingSaga } from './tenant-onboarding/tenant-onboarding.saga.ts';

/**
 * Identity's sagas, for every module that starts or follows one: the saga engine with the three sagas identity owns,
 * over the saga log of the `sagas` service, which it reaches with `SAGA_LOG_DB_*`.
 */
@Module({
  imports: [
    SagaEngineModule.forRoot({
      sagas: [
        TenantOnboardingSaga,
        DeleteAccountSaga,
        MoveTenantSaga,
        DeleteTenantSaga,
      ],
      log: SagaLogConnection.Configured,
    }),
  ],
  providers: [{ provide: SagaRequests, useClass: EngineSagaRequests }],
  exports: [SagaRequests],
})
export class SagaRequestsModule {}
