import { ObservabilityRateLimitDegradationReporter } from '../observability-rate-limit-degradation-reporter.ts';
import { RateLimitMetricAttribute } from '../observability-rate-limit-degradation-reporter.ts';
import { RateLimitMetricName } from '../observability-rate-limit-degradation-reporter.ts';
import { RateLimitOperation } from '../rate-limit-operation.enum.ts';
import type { RateLimitRule } from '../rate-limit-rule.ts';
import {
  InMemoryMetrics,
  MeasurementType,
  RecordingLogger,
} from '@platform/observability/test-utils';
import { LogLevel } from '@platform/observability';

const RULE: RateLimitRule = { name: 'observed', limit: 5, windowMs: 1000 };

describe('ObservabilityRateLimitDegradationReporter', () => {
  it('increments the degraded counter with the error code when it is valid', () => {
    const metrics = new InMemoryMetrics();
    const reporter = new ObservabilityRateLimitDegradationReporter(metrics);
    const error = Object.assign(new Error('down'), {
      code: 'PLATFORM.VALKEY.DOWN',
    });
    reporter.degraded(RateLimitOperation.Consume, RULE, error);
    expect(metrics.increments).toEqual([
      {
        name: RateLimitMetricName.Degraded,
        attributes: {
          [RateLimitMetricAttribute.Operation]: RateLimitOperation.Consume,
          [RateLimitMetricAttribute.Rule]: RULE.name,
          [RateLimitMetricAttribute.ErrorName]: 'Error',
          [RateLimitMetricAttribute.ErrorCode]: 'PLATFORM.VALKEY.DOWN',
        },
        type: MeasurementType.Counter,
        value: 1,
      },
    ]);
  });

  it('omits the error code when the error has none valid', () => {
    const metrics = new InMemoryMetrics();
    const reporter = new ObservabilityRateLimitDegradationReporter(metrics);
    reporter.degraded(RateLimitOperation.Peek, RULE, new Error('down'));
    expect(metrics.increments[0]?.attributes).not.toHaveProperty(
      RateLimitMetricAttribute.ErrorCode,
    );
  });

  it('writes a warning to the logger', () => {
    const logger = new RecordingLogger();
    const reporter = new ObservabilityRateLimitDegradationReporter(
      undefined,
      logger,
    );
    reporter.degraded(RateLimitOperation.Reset, RULE, new TypeError('bad'));
    expect(logger.entries).toEqual([
      {
        level: LogLevel.Warn,
        message: 'Rate limiter degraded to local mode',
        fields: {
          operation: RateLimitOperation.Reset,
          rule: RULE.name,
          errorName: 'TypeError',
          errorCode: undefined,
        },
      },
    ]);
  });

  it('does nothing without metrics or logger', () => {
    const reporter = new ObservabilityRateLimitDegradationReporter();
    expect(() =>
      reporter.degraded(RateLimitOperation.Consume, RULE, new Error('x')),
    ).not.toThrow();
  });
});
