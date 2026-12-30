import { ErrorMetricAttributes } from './error-metric-attributes.ts';
import type { MetricsPort } from './metrics.port.ts';

/** Metrics published by observability. Each library declares its own. */
export enum PlatformMetric {
  /** Error counter by `SERVICE.SUBMODULE.ERROR` code. */
  Errors = 'platform.errors',
}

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
