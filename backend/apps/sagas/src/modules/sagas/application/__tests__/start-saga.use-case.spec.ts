import { IdentityCall } from '@contracts/identity';
import { SagaType } from '@contracts/sagas';
import { SagaStatus } from '../../domain/saga.enum.ts';
import { SagasHarness } from '../../__tests__/utils/index.ts';

const { USER, SAGA_ID } = SagasHarness;
const deletion = {
  sagaId: SAGA_ID,
  tenantId: USER.homeTenantId,
  requestedBy: USER.userId,
  saga: { type: SagaType.DeleteAccount, state: { user: USER } },
} as const;

describe('StartSagaUseCase', () => {
  it('runs the saga of the requested type with its state', async () => {
    const harness = new SagasHarness();

    await harness.starter.execute(deletion);

    expect(harness.participants.callIds()).toContain(IdentityCall.EraseUser);
    await expect(harness.kit.store.get(SAGA_ID)).resolves.toMatchObject({
      status: SagaStatus.Completed,
    });
  });

  it('runs a repeated start once', async () => {
    const harness = new SagasHarness();

    await harness.starter.execute(deletion);
    await harness.starter.execute(deletion);

    expect(
      harness.participants
        .callIds()
        .filter((call) => call === IdentityCall.EraseUser),
    ).toHaveLength(1);
  });

  it('keeps the deadline the starter gave', async () => {
    const harness = new SagasHarness();

    await harness.starter.execute({ ...deletion, deadlineMs: 60_000 });

    await expect(harness.kit.store.get(SAGA_ID)).resolves.toMatchObject({
      deadlineAt: new Date(harness.kit.clock.now().getTime() + 60_000),
    });
  });
});
