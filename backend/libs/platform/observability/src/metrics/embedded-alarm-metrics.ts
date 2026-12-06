import type { Clock } from '@platform/kernel';
import type { AlarmDimension, AlarmMetric } from './alarm-metric.enum.ts';
import { AlarmMetricsPort } from './alarm-metrics.port.ts';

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
   * Writes one embedded metric format line that adds one to the counter, by service and, with extra dimensions, also
   * by service and those dimensions.
   * @param metric Counter to add to.
   * @param dimensions Values of the extra dimensions.
   */
  override count(
    metric: AlarmMetric,
    dimensions: Readonly<Partial<Record<AlarmDimension, string>>> = {},
  ): void {
    const extra = Object.keys(dimensions);
    const service = EmbeddedAlarmMetrics.SERVICE_DIMENSION;
    this.stream.write(
      `${JSON.stringify({
        _aws: {
          Timestamp: this.clock.now().getTime(),
          CloudWatchMetrics: [
            {
              Namespace: EmbeddedAlarmMetrics.NAMESPACE,
              Dimensions:
                extra.length === 0
                  ? [[service]]
                  : [[service], [service, ...extra]],
              Metrics: [{ Name: metric, Unit: EmbeddedAlarmMetrics.UNIT }],
            },
          ],
        },
        [service]: this.service,
        ...dimensions,
        [metric]: 1,
      })}\n`,
    );
  }
}
