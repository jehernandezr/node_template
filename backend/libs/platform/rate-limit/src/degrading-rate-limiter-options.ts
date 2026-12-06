import type { RateLimitDegradationReporter } from './rate-limit-degradation-reporter.ts';
import type { RateLimitDegradedListener } from './rate-limit-degraded-listener.ts';
import type { RateLimiter } from './rate-limiter.ts';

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
