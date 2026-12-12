import { InMemorySagaDirectory } from './in-memory-saga-directory.ts';
import { SagaEngineKit } from './saga-engine-kit.ts';
import { RecordingParticipants } from '../../../../__tests__/utils/index.ts';
import { ListUnsettledSagasUseCase } from '../../application/list-unsettled-sagas.use-case.ts';
import { ReadSagaUseCase } from '../../application/read-saga.use-case.ts';
import { StartSagaUseCase } from '../../application/start-saga.use-case.ts';
import { DeleteAccountSaga } from '../../application/sagas/delete-account/delete-account.saga.ts';
import { MoveTenantSaga } from '../../application/sagas/move-tenant/move-tenant.saga.ts';
import { TenantOnboardingSaga } from '../../application/sagas/tenant-onboarding/tenant-onboarding.saga.ts';

/** The use cases of the sagas service over an in-memory engine whose participants answer every step. */
export class SagasHarness {
  static readonly USER = {
    userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01',
    homeTenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01',
  };
  static readonly SAGA_ID = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f02';

  readonly participants = new RecordingParticipants();
  readonly directory = new InMemorySagaDirectory();
  readonly kit = new SagaEngineKit({
    invoker: this.participants,
    definitions: [
      new TenantOnboardingSaga(),
      new DeleteAccountSaga(),
      new MoveTenantSaga(),
    ],
    directory: this.directory,
  });
  readonly starter = new StartSagaUseCase(this.kit.sagas);
  readonly reader = new ReadSagaUseCase(this.kit.sagas, this.directory);
  readonly unsettled = new ListUnsettledSagasUseCase(this.kit.store);
}
