import { Injectable } from '@nestjs/common';
import { IdentityErrorCode } from '@contracts/identity';
import { LoggerPort } from '@platform/observability';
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

  private static readonly RELEASE_FAILED =
    'Failure cap unit could not be given back';

  constructor(
    private readonly limiter: StrictRateLimiter,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Checks a secret the user typed under the cap. One unit is spent before the comparison, so concurrent attempts
   * cannot all pass the cap before any of them is counted; a right secret, or a comparison that throws, gives the
   * unit back. Giving it back is best effort: when the limiter fails then, the failure is logged and the match or the
   * comparison error is what the caller gets.
   * @param userId User who typed the secret.
   * @param compare Compares the secret and resolves `true` when it matches.
   * @returns Whether the secret matched.
   * @throws IdentityError `IDENTITY.MFA.TOO_MANY_ATTEMPTS`, with `Retry-After`, without comparing when the cap is spent.
   */
  async check(
    userId: string,
    compare: () => Promise<boolean>,
  ): Promise<boolean> {
    const budget = await this.limiter.consume(userId, UserFailureCap.RULE);
    if (!budget.allowed) {
      throw IdentityError.retryAfter(
        IdentityErrorCode.MfaTooManyAttempts,
        budget.retryAfterMs,
      );
    }
    let matched: boolean;
    try {
      matched = await compare();
    } catch (error) {
      await this.giveBack(userId);
      throw error;
    }
    if (matched) {
      await this.giveBack(userId);
    }
    return matched;
  }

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

  private async giveBack(userId: string): Promise<void> {
    try {
      await this.limiter.release(userId, UserFailureCap.RULE);
    } catch (error) {
      this.logger.warn(UserFailureCap.RELEASE_FAILED, {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
