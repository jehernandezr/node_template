import { Injectable } from '@nestjs/common';
import { IdentityErrorCode } from '@contracts/identity';
import { RateLimitRule, StrictRateLimiter } from '@platform/rate-limit';
import { LockoutRules } from '../../../shared/constants/lockout.constants.js';
import { IdentityError } from '../../../shared/errors/identity.error.js';
import { MfaAttemptRule } from '../domain/mfa-attempt-rule.enum.js';

/**
 * Per-user cap on wrong secrets typed by a signed-in or half signed-in user: second-factor codes across every
 * challenge and current passwords when changing it. Ten in fifteen minutes stop the next check until the window
 * slides. It never degrades to a per-process count: with Valkey down every check fails with 503.
 */
@Injectable()
export class UserFailureCap {
  private static readonly RULE = RateLimitRule.define({
    name: MfaAttemptRule.User,
    limit: LockoutRules.mfa.maxFailures,
    windowMs: LockoutRules.mfa.windowMs,
  });

  constructor(private readonly limiter: StrictRateLimiter) {}

  /**
   * Fails when the user already spent the cap.
   * @param userId User.
   * @throws IdentityError `IDENTITY.MFA.TOO_MANY_ATTEMPTS`, with `Retry-After`, when the cap is spent.
   */
  async assertOpen(userId: string): Promise<void> {
    const budget = await this.limiter.peek(userId, UserFailureCap.RULE);
    if (!budget.allowed) {
      throw IdentityError.retryAfter(
        IdentityErrorCode.MfaTooManyAttempts,
        budget.retryAfterMs,
      );
    }
  }

  /**
   * Counts one wrong secret of the user.
   * @param userId User.
   */
  async countFailure(userId: string): Promise<void> {
    await this.limiter.consume(userId, UserFailureCap.RULE);
  }

  /**
   * Clears the count once the user proved a second factor.
   * @param userId User.
   */
  async clear(userId: string): Promise<void> {
    await this.limiter.reset(userId, UserFailureCap.RULE);
  }
}
