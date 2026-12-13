import {
  InMemoryMetrics,
  MeasurementType,
} from '@platform/observability/test-utils';
import { CacheMetrics } from '../cache-metrics.ts';
import { MetricsCacheErrorReporter } from '../metrics-cache-error-reporter.ts';

describe('MetricsCacheErrorReporter', () => {
  it('counts each reported failure under the cache name', () => {
    const port = new InMemoryMetrics();
    const reporter = new MetricsCacheErrorReporter(
      new CacheMetrics(port),
      'orders',
    );

    reporter.report(new Error('down'));

    expect(port.increments).toEqual([
      {
        name: 'platform.cache.errors',
        attributes: { 'error.name': 'Error', cache: 'orders' },
        type: MeasurementType.Counter,
        value: 1,
      },
    ]);
  });
});
