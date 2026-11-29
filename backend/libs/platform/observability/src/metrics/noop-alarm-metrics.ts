import { AlarmMetricsPort } from './alarm-metrics.port.js';

/** Alarm counters that go nowhere: the default outside AWS, where no CloudWatch alarm reads them. */
export class NoopAlarmMetrics extends AlarmMetricsPort {
  /**
   * No effect: no alarm reads the counters.
   */
  override count(): void {}
}
