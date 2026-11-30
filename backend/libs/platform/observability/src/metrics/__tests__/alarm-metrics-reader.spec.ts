import { ConfigValidationError } from '@platform/config';
import { FixedClock } from '@platform/kernel/test-utils';
import { AlarmMetric } from '../alarm-metric.enum.js';
import { AlarmMetricsReader } from '../alarm-metrics-reader.js';
import { EmbeddedAlarmMetrics } from '../embedded-alarm-metrics.js';
import { NoopAlarmMetrics } from '../noop-alarm-metrics.js';

describe('AlarmMetricsReader', () => {
  const reader = new AlarmMetricsReader(new FixedClock());

  it('writes embedded metric format lines with ALARM_METRICS_ENABLED', () => {
    expect(
      reader.read({ SERVICE_NAME: 'tasks', ALARM_METRICS_ENABLED: 'true' }),
    ).toBeInstanceOf(EmbeddedAlarmMetrics);
  });

  it('counts nowhere by default', () => {
    const metrics = reader.read({ SERVICE_NAME: 'tasks' });

    expect(metrics).toBeInstanceOf(NoopAlarmMetrics);
    expect(() => metrics.count(AlarmMetric.HttpServerErrors)).not.toThrow();
  });

  it('rejects an environment without SERVICE_NAME', () => {
    expect(() => reader.read({ ALARM_METRICS_ENABLED: 'true' })).toThrow(
      ConfigValidationError,
    );
  });
});
