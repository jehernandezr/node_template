import { IdentityErrorCode } from '@contracts/identity';
import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryRateLimiter, StrictRateLimiter } from '@platform/rate-limit';
import { LockoutRules } from '../../../../shared/constants/lockout.constants.js';
import { UserFailureCap } from '../user-failure-cap.js';

const USER = '01941f29-7c00-7000-8000-000000000021';
const ALLOWED_FAILURES = LockoutRules.mfa.maxFailures;

const capOver = (): UserFailureCap =>
  new UserFailureCap(
    new StrictRateLimiter(new InMemoryRateLimiter({ clock: new FixedClock() })),
  );

const wrong = (): Promise<boolean> => Promise.resolve(false);

describe('UserFailureCap.check', () => {
  it('compares ten wrong secrets and refuses the eleventh without comparing it', async () => {
    const cap = capOver();
    for (let attempt = 0; attempt < ALLOWED_FAILURES; attempt += 1) {
      await expect(cap.check(USER, wrong)).resolves.toBe(false);
    }
    let compared = false;

    await expect(
      cap.check(USER, () => {
        compared = true;
        return Promise.resolve(true);
      }),
    ).rejects.toMatchObject({ code: IdentityErrorCode.MfaTooManyAttempts });
    expect(compared).toBe(false);
  });

  it('gives the unit back when the comparison throws', async () => {
    const cap = capOver();
    const broken = new Error('credentials unavailable');
    for (let attempt = 0; attempt < 2 * ALLOWED_FAILURES; attempt += 1) {
      await expect(cap.check(USER, () => Promise.reject(broken))).rejects.toBe(
        broken,
      );
    }

    await expect(cap.check(USER, wrong)).resolves.toBe(false);
  });

  it('gives the unit back after a right secret', async () => {
    const cap = capOver();
    for (let attempt = 0; attempt < 2 * ALLOWED_FAILURES; attempt += 1) {
      await expect(cap.check(USER, () => Promise.resolve(true))).resolves.toBe(
        true,
      );
    }

    await expect(cap.check(USER, wrong)).resolves.toBe(false);
  });
});
