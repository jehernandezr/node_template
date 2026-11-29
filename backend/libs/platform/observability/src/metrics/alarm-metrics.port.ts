import type { AlarmMetric } from './alarm-metric.enum.js';

/** Counts the events that the CloudWatch alarms of a service watch. */
export abstract class AlarmMetricsPort {
  /**
   * Adds one to an alarm counter of this service.
   * @param metric Counter to add to.
   */
  abstract count(metric: AlarmMetric): void;
}
