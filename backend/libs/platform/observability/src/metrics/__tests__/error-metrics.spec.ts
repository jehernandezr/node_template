import { ErrorMetrics } from '../error-metrics.ts';
import { MetricAttribute } from '../error-metric-attributes.ts';
import { PlatformMetric } from '../error-metrics.ts';
import { InMemoryMetrics } from '../../__tests__/utils/in-memory-metrics.ts';
import { DependencyTimeoutError } from './utils/dependency-timeout.error.ts';

describe('ErrorMetrics', () => {
  it('counts a recorded error by its code', () => {
    const port = new InMemoryMetrics();

    new ErrorMetrics(port).record(new DependencyTimeoutError('slow'));

    expect(
      port.total(PlatformMetric.Errors, {
        [MetricAttribute.ErrorCode]: 'PLATFORM.CACHE.TIMEOUT',
      }),
    ).toBe(1);
  });
});
