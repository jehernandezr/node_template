import { ActorGuards, type Actor } from '@platform/auth';
import { RateLimiter } from '@platform/rate-limit';
import type { ClientInfo } from './client-info.ts';
import { HttpProblemError } from './http-problem.error.ts';
import { RateLimitTier } from './rate-limit-tier.enum.ts';
import type { RateLimitTierRules } from './rate-limit-tier-rules.ts';

/** Counts each request against the limit of its tier. */
export class RateLimitGate {
  constructor(
    private readonly limiter: RateLimiter,
    private readonly rules: RateLimitTierRules,
  ) {}

  /**
   * Consumes one unit of the tier for the key.
   * @param tier Rate limit tier.
   * @param key Limited key.
   * @throws HttpProblemError (`PLATFORM.RATE_LIMIT.EXCEEDED`) with the wait time.
   */
  async check(tier: RateLimitTier, key: string): Promise<void> {
    const result = await this.limiter.consume(key, this.rules.ruleFor(tier));
    if (!result.allowed) {
      throw HttpProblemError.rateLimited(
        Math.max(1, Math.ceil(result.retryAfterMs / 1000)),
      );
    }
  }

  /**
   * Returns the limit key: by IP in the auth tier or without an actor; by actor in the others.
   * @param tier Rate limit tier.
   * @param client Client of the request.
   * @param actor Actor of the request.
   * @returns The key.
   */
  static keyFor(
    tier: RateLimitTier,
    client: ClientInfo,
    actor: Actor | null = null,
  ): string {
    if (tier === RateLimitTier.Auth || actor === null) {
      return `ip:${client.ip}`;
    }
    if (ActorGuards.isUser(actor)) {
      return `actor:${actor.tenantId}:${actor.userId}`;
    }
    if (ActorGuards.isServiceAccount(actor)) {
      return `actor:${actor.tenantId}:${actor.serviceAccountId}`;
    }
    if (ActorGuards.isCustomer(actor)) {
      return `actor:${actor.tenantId}:${actor.customerId}`;
    }
    return `system:${actor.name}`;
  }
}
