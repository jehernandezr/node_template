import type { AlarmDimension, AlarmMetric } from './alarm-metric.enum.ts';

/** Counts the events that the CloudWatch alarms of a service watch. */
export abstract class AlarmMetricsPort {
  /**
   * Adds one to an alarm counter of this service.
   * @param metric Counter to add to.
   * @param dimensions Values of the extra dimensions of the counter, such as the job of a failed run. The counter
   *   still counts by service alone, which is what the alarms read.
   */
  abstract count(
    metric: AlarmMetric,
    dimensions?: Readonly<Partial<Record<AlarmDimension, string>>>,
  ): void;
}
