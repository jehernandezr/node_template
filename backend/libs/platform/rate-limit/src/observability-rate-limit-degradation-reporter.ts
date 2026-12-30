import { ErrorDescriptor } from '@platform/kernel';
import type { LoggerPort, MetricsPort } from '@platform/observability';
import { RateLimitDegradationReporter } from './rate-limit-degradation-reporter.ts';
import type { RateLimitOperation } from './rate-limit-operation.enum.ts';
import type { RateLimitRule } from './rate-limit-rule.ts';

/** Names of the limiter metrics. */
export enum RateLimitMetricName {
  Degraded = 'platform.rate_limit.degraded',
}

/** Attributes of the limiter metrics. */
export enum RateLimitMetricAttribute {
  Operation = 'operation',
  Rule = 'rule',
  ErrorCode = 'error.code',
  ErrorName = 'error.name',
}

/** Records limiter failures as a metric and as a warning in the log. */
export class ObservabilityRateLimitDegradationReporter extends RateLimitDegradationReporter {
  constructor(
    private readonly metrics?: MetricsPort,
    private readonly logger?: LoggerPort,
  ) {
    super();
  }

  override degraded(
    operation: RateLimitOperation,
    rule: RateLimitRule,
    error: unknown,
  ): void {
    const description = ErrorDescriptor.describe(error);
    this.metrics?.increment(RateLimitMetricName.Degraded, {
      [RateLimitMetricAttribute.Operation]: operation,
      [RateLimitMetricAttribute.Rule]: rule.name,
      [RateLimitMetricAttribute.ErrorName]: description.name,
      ...(description.code === undefined
        ? {}
        : { [RateLimitMetricAttribute.ErrorCode]: description.code }),
    });
    this.logger?.warn('Rate limiter degraded to local mode', {
      operation,
      rule: rule.name,
      errorName: description.name,
      errorCode: description.code,
    });
  }
}
