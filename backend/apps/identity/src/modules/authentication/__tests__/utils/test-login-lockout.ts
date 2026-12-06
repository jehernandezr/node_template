import { Clock } from '@platform/kernel';
import { InMemoryRateLimiter, StrictRateLimiter } from '@platform/rate-limit';
import { EphemeralStore } from '../../../../shared/ephemeral/ephemeral-store.ts';
import { HmacSecretHasher } from '../../../../shared/security/hmac-secret-hasher.ts';
import { LockoutKeys } from '../../application/lockout-keys.ts';
import { LoginLockout } from '../../application/login-lockout.ts';
import { EphemeralLockoutStore } from '../../adapters/ephemeral-lockout-store.ts';
import { RateLimiterAttemptCounters } from '../../adapters/rate-limiter-attempt-counters.ts';

/**
 * The real lockout over in-memory doubles: counters in an `InMemoryRateLimiter` and lockouts in the
 * test `EphemeralStore`. Other modules count failures with the same rules.
 */
export class TestLoginLockout {
  readonly keys = new LockoutKeys(
    new HmacSecretHasher(['test', 'pepper'].join('-')),
  );
  readonly store: EphemeralLockoutStore;
  readonly lockout: LoginLockout;

  constructor(ephemeral: EphemeralStore, clock: Clock) {
    this.store = new EphemeralLockoutStore(ephemeral);
    this.lockout = new LoginLockout(
      new RateLimiterAttemptCounters(
        new StrictRateLimiter(new InMemoryRateLimiter({ clock })),
      ),
      this.store,
      this.keys,
    );
  }
}
