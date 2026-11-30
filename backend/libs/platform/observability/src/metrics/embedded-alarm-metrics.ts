import type { Clock } from '@platform/kernel';
import type { AlarmMetric } from './alarm-metric.enum.js';
import { AlarmMetricsPort } from './alarm-metrics.port.js';

/**
 * Writes each count as one CloudWatch embedded metric format line on stdout, which Fargate and Lambda send to
 * CloudWatch Logs, where it becomes a metric in the `Platform` namespace with the `Service` dimension. OpenTelemetry
 * metrics reach OpenObserve, which CloudWatch alarms cannot read.
 */
export class EmbeddedAlarmMetrics extends AlarmMetricsPort {
  static readonly NAMESPACE = 'Platform';
  static readonly SERVICE_DIMENSION = 'Service';
  private static readonly UNIT = 'Count';

  /**
   * @param service Value of the `Service` dimension.
   * @param clock Source of the timestamp of each line.
   * @param stream Where each line goes, ended with a newline: the process stdout by default.
   */
  constructor(
    private readonly service: string,
    private readonly clock: Clock,
    private readonly stream: Pick<
      NodeJS.WritableStream,
      'write'
    > = process.stdout,
  ) {
    super();
  }

  /**
   * Writes one embedded metric format line that adds one to the counter.
   * @param metric Counter to add to.
   */
  override count(metric: AlarmMetric): void {
    this.stream.write(
      `${JSON.stringify({
        _aws: {
          Timestamp: this.clock.now().getTime(),
          CloudWatchMetrics: [
            {
              Namespace: EmbeddedAlarmMetrics.NAMESPACE,
              Dimensions: [[EmbeddedAlarmMetrics.SERVICE_DIMENSION]],
              Metrics: [{ Name: metric, Unit: EmbeddedAlarmMetrics.UNIT }],
            },
          ],
        },
        [EmbeddedAlarmMetrics.SERVICE_DIMENSION]: this.service,
        [metric]: 1,
      })}\n`,
    );
  }
}
