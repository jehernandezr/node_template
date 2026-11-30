import type { AlarmMetric } from '../../metrics/alarm-metric.enum.js';
import { AlarmMetricsPort } from '../../metrics/alarm-metrics.port.js';

/** Alarm counters that keep every count in order, for tests. */
export class RecordingAlarmMetrics extends AlarmMetricsPort {
  readonly counts: AlarmMetric[] = [];

  override count(metric: AlarmMetric): void {
    this.counts.push(metric);
  }
}
