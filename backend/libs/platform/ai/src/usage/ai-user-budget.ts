import { DurationMs } from '@platform/kernel';
import { RateLimitRule, type RateLimiter } from '@platform/rate-limit';
import { AiError } from '../errors/ai-error.ts';
import type { LlmUsage } from '../llm/llm-types.ts';
import type { AiCallContext } from '../prompts/ai-call-context.ts';

/**
 * Daily token allowance of each user of a tenant, over a sliding window of the service's `RateLimiter`. A call is let
 * through while the user has tokens left and its input and output tokens are charged after it; the last call may go
 * past the allowance, and the window then refuses until enough of it slides out. Calls without a user are not limited.
 */
export class AiUserBudget {
  private readonly rule: RateLimitRule;

  /**
   * @param limiter The service's limiter, shared by its instances.
   * @param tokensPerDay Input and output tokens one user may spend in 24 hours.
   */
  constructor(
    private readonly limiter: RateLimiter,
    tokensPerDay: number,
  ) {
    this.rule = RateLimitRule.define({
      name: 'ai.user-tokens',
      limit: tokensPerDay,
      windowMs: DurationMs.Day,
    });
  }

  /**
   * Refuses a call when its user has no tokens left.
   * @param context Tenant and user of the call.
   * @throws AiError `USER_LIMIT_REACHED` with the wait until tokens free up.
   */
  async ensureAvailable(context: AiCallContext): Promise<void> {
    const key = AiUserBudget.keyOf(context);
    if (key === null) {
      return;
    }
    const result = await this.limiter.peek(key, this.rule);
    if (!result.allowed) {
      throw AiError.userLimitReached(result.retryAfterMs);
    }
  }

  /**
   * Charges the input and output tokens of a finished call, up to what the user had left.
   * @param context Tenant and user of the call.
   * @param usage Tokens of the call.
   */
  async charge(context: AiCallContext, usage: LlmUsage): Promise<void> {
    const key = AiUserBudget.keyOf(context);
    if (key === null) {
      return;
    }
    const { remaining } = await this.limiter.peek(key, this.rule);
    const cost = Math.min(usage.inputTokens + usage.outputTokens, remaining);
    if (cost > 0) {
      await this.limiter.consume(key, this.rule, cost);
    }
  }

  private static keyOf(context: AiCallContext): string | null {
    return context.userId === null
      ? null
      : `${context.tenantId}:${context.userId}`;
  }
}
