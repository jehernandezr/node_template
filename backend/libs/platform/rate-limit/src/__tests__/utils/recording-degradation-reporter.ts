import { RateLimitDegradationReporter } from '../../rate-limit-degradation-reporter.ts';
import type { RateLimitOperation } from '../../rate-limit-operation.enum.ts';
import type { RateLimitRule } from '../../rate-limit-rule.ts';

/** A failure received by {@link RecordingDegradationReporter}. */
export interface RecordedDegradation {
  readonly operation: RateLimitOperation;
  readonly rule: RateLimitRule;
  readonly error: unknown;
}

/** Reporter that stores each failure, for tests. */
export class RecordingDegradationReporter extends RateLimitDegradationReporter {
  readonly degradations: RecordedDegradation[] = [];

  override degraded(
    operation: RateLimitOperation,
    rule: RateLimitRule,
    error: unknown,
  ): void {
    this.degradations.push({ operation, rule, error });
  }
}
