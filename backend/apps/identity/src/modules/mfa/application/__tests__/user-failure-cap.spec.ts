import { IdentityErrorCode } from '@contracts/identity';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { InMemoryRateLimiter, StrictRateLimiter } from '@platform/rate-limit';
import { LockoutRules } from '../../../../shared/constants/lockout.constants.ts';
import { UserFailureCap } from '../user-failure-cap.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const ids = new SequentialIdGenerator();

const USER = ids.next().toString();
const ALLOWED_FAILURES = LockoutRules.mfa.maxFailures;

/** In-memory limiter whose `release` fails, as Valkey failing between the consume and the release. */
class UnreleasableRateLimiter extends InMemoryRateLimiter {
  override release(): Promise<void> {
    return Promise.reject(new Error('valkey unavailable'));
  }
}

const capOver = (
  limiter = new InMemoryRateLimiter({ clock: new FixedClock() }),
  logger = new RecordingLogger(),
): UserFailureCap => new UserFailureCap(new StrictRateLimiter(limiter), logger);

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

  it('returns the match when giving the unit back fails, and logs the failure', async () => {
    const logger = new RecordingLogger();
    const cap = capOver(
      new UnreleasableRateLimiter({ clock: new FixedClock() }),
      logger,
    );

    await expect(cap.check(USER, () => Promise.resolve(true))).resolves.toBe(
      true,
    );
    expect(logger.entries).toEqual([
      expect.objectContaining({
        fields: { error: 'valkey unavailable' },
      }),
    ]);
  });

  it('keeps the comparison error when giving the unit back fails', async () => {
    const cap = capOver(
      new UnreleasableRateLimiter({ clock: new FixedClock() }),
    );
    const broken = new Error('credentials unavailable');

    await expect(cap.check(USER, () => Promise.reject(broken))).rejects.toBe(
      broken,
    );
  });
});
