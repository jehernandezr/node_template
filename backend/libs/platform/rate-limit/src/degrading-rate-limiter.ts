import { PrimitivesGuard } from '@platform/primitives';
import type { RateLimitDegradationReporter } from './rate-limit-degradation-reporter.ts';
import { RateLimitOperation } from './rate-limit-operation.enum.ts';
import type { RateLimitResult } from './rate-limit-result.ts';
import type { RateLimitRule } from './rate-limit-rule.ts';
import { RateLimitCallValidator } from './rate-limit-call-validator.ts';
import { RateLimiter } from './rate-limiter.ts';

/** Notice that the shared limiter failed and the local one responded. */
export type RateLimitDegradedListener = (
  operation: RateLimitOperation,
  rule: RateLimitRule,
  error: unknown,
) => void;

/** Options of {@link DegradingRateLimiter}. */
export interface DegradingRateLimiterOptions {
  /** Limiter shared between instances, usually the Valkey one. */
  readonly primary: RateLimiter;
  /**
   * Divides the limit of each rule while the local limiter responds,
   * usually the number of service instances: each one counts only its own
   * traffic, and together they should not let through much more than the global limit.
   */
  readonly localDivisor: number;
  /** Local limiter, usually an `InMemoryRateLimiter`. */
  readonly fallback: RateLimiter;
  /**
   * Called with each failure of the shared limiter. An exception inside
   * it is ignored.
   */
  readonly onDegraded?: RateLimitDegradedListener;
  /** Reports each failure. `NoopRateLimitDegradationReporter` discards them. */
  readonly reporter: RateLimitDegradationReporter;
}

/**
 * {@link RateLimiter} that uses the shared limiter and, if it fails, a
 * local one with the limit divided by `localDivisor`. A service without Valkey
 * keeps limiting, more loosely, instead of rejecting everything or not limiting.
 *
 * Any failure of the shared one degrades, because the arguments were already
 * validated before calling it. To avoid waiting for the timeout of each
 * call while Valkey is down, `primary` should go through a
 * circuit breaker.
 */
export class DegradingRateLimiter extends RateLimiter {
  private readonly primary: RateLimiter;
  private readonly fallback: RateLimiter;
  private readonly localDivisor: number;
  private readonly onDegraded: RateLimitDegradedListener | null;
  private readonly reporter: RateLimitDegradationReporter;

  /** @throws InvalidArgumentError if `localDivisor` is not a positive integer. */
  constructor(options: DegradingRateLimiterOptions) {
    super();
    this.localDivisor = PrimitivesGuard.instance.positiveInteger(
      'localDivisor',
      options.localDivisor,
    );
    this.primary = options.primary;
    this.fallback = options.fallback;
    this.onDegraded = options.onDegraded ?? null;
    this.reporter = options.reporter;
  }

  /**
   * Consumes from the shared limiter, or from the local one with the divided limit if it fails.
   * A cost that the local limit does not admit would never fit: it is clamped.
   */
  override async consume(
    key: string,
    rule: RateLimitRule,
    cost = 1,
  ): Promise<RateLimitResult> {
    RateLimitCallValidator.validate(key, rule, cost);
    try {
      return await this.primary.consume(key, rule, cost);
    } catch (error) {
      this.degraded(RateLimitOperation.Consume, rule, error);
      const local = this.localRule(rule);
      return this.fallback.consume(key, local, Math.min(cost, local.limit));
    }
  }

  /** Reads the shared limiter's state, or the local one's if it fails. */
  override async peek(
    key: string,
    rule: RateLimitRule,
  ): Promise<RateLimitResult> {
    RateLimitCallValidator.validate(key, rule);
    try {
      return await this.primary.peek(key, rule);
    } catch (error) {
      this.degraded(RateLimitOperation.Peek, rule, error);
      return this.fallback.peek(key, this.localRule(rule));
    }
  }

  /**
   * Deletes in both limiters. If the shared one fails it only warns: whoever
   * resets (for example, after a successful login) must not fail
   * because of it, and the old counter expires on its own with its window.
   */
  override async reset(key: string, rule: RateLimitRule): Promise<void> {
    RateLimitCallValidator.validate(key, rule);
    await this.fallback.reset(key, this.localRule(rule));
    try {
      await this.primary.reset(key, rule);
    } catch (error) {
      this.degraded(RateLimitOperation.Reset, rule, error);
    }
  }

  /**
   * Gives back in both limiters, like `reset`: a count the local limiter took while the shared one was down is
   * lowered too. If the shared one fails it only warns, and the unit stays counted until its window passes.
   */
  override async release(
    key: string,
    rule: RateLimitRule,
    cost = 1,
  ): Promise<void> {
    RateLimitCallValidator.validate(key, rule, cost);
    const local = this.localRule(rule);
    await this.fallback.release(key, local, Math.min(cost, local.limit));
    try {
      await this.primary.release(key, rule, cost);
    } catch (error) {
      this.degraded(RateLimitOperation.Release, rule, error);
    }
  }

  /** The rule that the local limiter applies. Keeps name and window. */
  private localRule(rule: RateLimitRule): RateLimitRule {
    return {
      name: rule.name,
      windowMs: rule.windowMs,
      limit: Math.max(1, Math.floor(rule.limit / this.localDivisor)),
    };
  }

  /**
   * The warning is diagnostic: it must not change the limiter's response.
   * The report is diagnostic: it must not change the limiter's response.
   */
  private degraded(
    operation: RateLimitOperation,
    rule: RateLimitRule,
    error: unknown,
  ): void {
    try {
      this.onDegraded?.(operation, rule, error);
    } catch {}
    try {
      this.reporter.degraded(operation, rule, error);
    } catch {}
  }
}
