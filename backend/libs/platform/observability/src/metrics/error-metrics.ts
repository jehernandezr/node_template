import { PlatformMetric } from './platform-metric.enum.ts';
import { ErrorMetricAttributes } from './error-metric-attributes.ts';
import type { MetricsPort } from './metrics.port.ts';

/** Counts an error by its code, to alert by code and not only by rate. */
export class ErrorMetrics {
  constructor(private readonly port: MetricsPort) {}

  /**
   * Counts an error by its code and name.
   * @param error Error to count.
   */
  record(error: unknown): void {
    this.port.increment(PlatformMetric.Errors, ErrorMetricAttributes.of(error));
  }
}
