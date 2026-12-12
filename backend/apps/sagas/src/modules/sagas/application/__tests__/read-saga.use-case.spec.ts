import { TenantSagaStatus } from '@contracts/platform';
import { SagaType } from '@contracts/sagas';
import { SagasHarness } from '../../__tests__/utils/index.ts';

const { USER, SAGA_ID } = SagasHarness;
const OTHER_USER = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b09';

const started = async () => {
  const harness = new SagasHarness();
  await harness.starter.execute({
    sagaId: SAGA_ID,
    tenantId: USER.homeTenantId,
    requestedBy: USER.userId,
    saga: { type: SagaType.DeleteAccount, state: { user: USER } },
  });
  return harness;
};

describe('ReadSagaUseCase', () => {
  it('shows a saga to whoever requested it', async () => {
    const harness = await started();

    await expect(
      harness.reader.forRequester(SAGA_ID, USER.userId),
    ).resolves.toEqual({
      sagaId: SAGA_ID,
      type: SagaType.DeleteAccount,
      status: TenantSagaStatus.Completed,
      startedAt: harness.kit.clock.now().toISOString(),
      finishedAt: harness.kit.clock.now().toISOString(),
    });
  });

  it('hides a saga from anyone else', async () => {
    const harness = await started();

    await expect(
      harness.reader.forRequester(SAGA_ID, OTHER_USER),
    ).resolves.toBeNull();
  });

  it('finds a saga by its id for the service that started it', async () => {
    const harness = await started();

    await expect(harness.reader.byId(SAGA_ID)).resolves.toMatchObject({
      sagaId: SAGA_ID,
      status: TenantSagaStatus.Completed,
    });
  });

  it('answers nothing for a saga that does not exist', async () => {
    const harness = new SagasHarness();

    await expect(harness.reader.byId(SAGA_ID)).resolves.toBeNull();
  });
});
