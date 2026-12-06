import type { RateLimitResult } from './rate-limit-result.ts';
import type { RateLimitRule } from './rate-limit-rule.ts';

/**
 * Per-key rate limit port with a sliding window. The
 * implementations validate with `RateLimitCallValidator.validate` and throw
 * `InvalidArgumentError` before counting anything.
 */
export abstract class RateLimiter {
  /**
   * Counts `cost` units if they fit in the limit. A rejected operation does not
   * count, so insisting does not lengthen the wait.
   * @param cost Units of the operation, from 1 to `rule.limit`. Defaults to 1.
   * @param key Limited key.
   * @param rule Rule to apply.
   * @returns Whether it was allowed and the remaining capacity.
   */
  abstract consume(
    key: string,
    rule: RateLimitRule,
    cost?: number,
  ): Promise<RateLimitResult>;

  /**
   * What `consume` would return with cost 1, without counting.
   * @param key Limited key.
   * @param rule Rule to apply.
   * @returns The current result.
   */
  abstract peek(key: string, rule: RateLimitRule): Promise<RateLimitResult>;

  /**
   * Deletes what was counted for the key in that rule.
   * @param key Limited key.
   * @param rule Rule whose count is deleted.
   */
  abstract reset(key: string, rule: RateLimitRule): Promise<void>;

  /**
   * Gives back units that `consume` counted, so an operation that turned out not to count leaves the limit as it
   * found it. The units come off the current window, then off the previous one if the window moved on; the count
   * never goes below zero.
   * @param key Limited key.
   * @param rule Rule whose count is lowered.
   * @param cost Units to give back, from 1 to `rule.limit`. Defaults to 1.
   */
  abstract release(
    key: string,
    rule: RateLimitRule,
    cost?: number,
  ): Promise<void>;
}
