import type {
  AlarmDimension,
  AlarmMetric,
} from '../../metrics/alarm-metric.enum.ts';
import { AlarmMetricsPort } from '../../metrics/alarm-metrics.port.ts';

/** Alarm counters that keep every count in order, for tests. */
export class RecordingAlarmMetrics extends AlarmMetricsPort {
  readonly counts: AlarmMetric[] = [];
  readonly dimensions: Readonly<Partial<Record<AlarmDimension, string>>>[] = [];

  override count(
    metric: AlarmMetric,
    dimensions: Readonly<Partial<Record<AlarmDimension, string>>> = {},
  ): void {
    this.counts.push(metric);
    this.dimensions.push(dimensions);
  }
}
