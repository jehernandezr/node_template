import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { InMemoryEphemeralStore } from '../../../../__tests__/utils/index.ts';
import { LockoutRules } from '../../../../shared/constants/lockout.constants.ts';
import { InMemoryUsersFacade } from '../../../users/__tests__/utils/index.ts';
import { TestLoginLockout } from '../../__tests__/utils/index.ts';
import { UnlockAccountUseCase } from '../unlock-account.use-case.ts';

const ids = new SequentialIdGenerator();

const IP = '203.0.113.20';
const HOME = ids.next().toString();

describe('UnlockAccount', () => {
  it('lifts the lock that the failed sign-ins of the user left', async () => {
    const clock = new FixedClock();
    const users = new InMemoryUsersFacade(new SequentialIdGenerator());
    const { lockout, keys } = new TestLoginLockout(
      new InMemoryEphemeralStore(clock),
      clock,
    );
    const user = await users.register({
      email: 'locked@example.com',
      password: ['not', 'used', 'here'].join('-'),
      displayName: 'Locked',
      locale: 'es-MX',
      homeTenantId: HOME,
    });
    const account = keys.account('locked@example.com');
    for (
      let attempt = 0;
      attempt < LockoutRules.origin.maxFailures;
      attempt += 1
    ) {
      await lockout.recordFailure(account, IP);
    }

    await new UnlockAccountUseCase(users, lockout, keys).execute(user);

    await expect(lockout.remainingLockMs(account, IP)).resolves.toBeNull();
  });
});
