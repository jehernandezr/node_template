import { SagaType } from '@contracts/sagas';
import { SagaEngineKit } from './saga-engine-kit.ts';
import { SagaInstanceBuilder } from './saga-instance-builder.ts';
import { RecordingParticipants } from '../../../../__tests__/utils/index.ts';
import { InterveneSagaUseCase } from '../../application/intervene-saga.use-case.ts';
import { ListUnsettledSagasUseCase } from '../../application/list-unsettled-sagas.use-case.ts';
import { ReadSagaUseCase } from '../../application/read-saga.use-case.ts';
import { SagaStatus } from '../../domain/saga.enum.ts';

/** The use cases of the sagas service over an in-memory saga log, where a test records the sagas a service ran. */
export class SagasHarness {
  static readonly USER = {
    userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01',
    homeTenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01',
  };
  static readonly SAGA_ID = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f02';

  readonly kit = new SagaEngineKit({
    invoker: new RecordingParticipants(),
    definitions: [],
  });
  readonly reader = new ReadSagaUseCase(this.kit.sagas);
  readonly unsettled = new ListUnsettledSagasUseCase(this.kit.store);
  readonly intervention = new InterveneSagaUseCase(
    this.kit.sagas,
    this.kit.store,
  );

  /**
   * Records in the log the account deletion that `USER` requested, as identity would have run it.
   * @param status Status the saga reached.
   */
  async record(status: SagaStatus = SagaStatus.Completed): Promise<void> {
    const now = this.kit.clock.now();
    await this.kit.store.create(
      SagaInstanceBuilder.aSaga()
        .with({
          id: SagasHarness.SAGA_ID,
          type: SagaType.DeleteAccount,
          status,
          context: {
            tenantId: SagasHarness.USER.homeTenantId,
            actorId: SagasHarness.USER.userId,
          },
          createdAt: now,
          updatedAt: now,
        })
        .build(),
    );
  }
}
