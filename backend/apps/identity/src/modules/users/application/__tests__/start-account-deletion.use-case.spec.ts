import { SagaType } from '@contracts/sagas';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RecordingSagaRequests } from '../../../../__tests__/utils/index.ts';
import { InMemoryAccessFacade } from '../../../access/__tests__/utils/index.ts';
import { StartAccountDeletionUseCase } from '../start-account-deletion.use-case.ts';

const HOME = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01';
const ACME = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a02';
const USER = {
  userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01',
  homeTenantId: HOME,
};

/** A user who belongs to two tenants, and the use case that starts the deletion of their account. */
class AccountDeletionFixture {
  readonly access = new InMemoryAccessFacade()
    .addMembership(USER.userId, HOME)
    .addMembership(USER.userId, ACME);
  readonly sagas = new RecordingSagaRequests();
  readonly start = new StartAccountDeletionUseCase(
    this.sagas,
    this.access,
    new SequentialIdGenerator(),
  );

  /**
   * Lists the tenants the user is leaving.
   * @returns Tenants whose departure is reserved, in a fixed order.
   */
  leavingTenants(): readonly string[] {
    return [HOME, ACME].filter((tenantId) =>
      this.access.isLeaving(USER.userId, tenantId),
    );
  }
}

describe('StartAccountDeletion', () => {
  it('reserves the departure from every tenant and asks for the deletion saga in the home tenant', async () => {
    const fixture = new AccountDeletionFixture();

    const { sagaId } = await fixture.start.execute(USER);

    expect(fixture.leavingTenants()).toEqual([HOME, ACME]);
    expect(fixture.sagas.started).toEqual([
      {
        sagaId,
        tenantId: HOME,
        requestedBy: USER.userId,
        saga: { type: SagaType.DeleteAccount, state: { user: USER } },
      },
    ]);
  });

  it('gives back the departures it reserved when the saga cannot be asked for', async () => {
    const fixture = new AccountDeletionFixture();
    fixture.sagas.failure = new Error('outbox unavailable');

    await expect(fixture.start.execute(USER)).rejects.toThrow(
      'outbox unavailable',
    );

    expect(fixture.leavingTenants()).toEqual([]);
  });

  it('keeps the departures of an earlier deletion in flight when a repeated request fails', async () => {
    const fixture = new AccountDeletionFixture();
    await fixture.access.reserveDepartures({
      userId: USER.userId,
      homeTenantId: HOME,
    });
    fixture.sagas.failure = new Error('outbox unavailable');

    await expect(fixture.start.execute(USER)).rejects.toThrow(
      'outbox unavailable',
    );

    expect(fixture.leavingTenants()).toEqual([HOME, ACME]);
  });
});
