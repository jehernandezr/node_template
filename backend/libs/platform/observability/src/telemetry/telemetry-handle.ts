import type { MetricsPort } from '../metrics/metrics.port.ts';

/** What the rest of the platform sees of the started telemetry. */
export abstract class TelemetryHandle {
  /** `false` with `OTEL_SDK_DISABLED` or `disabled: true`. */
  abstract readonly enabled: boolean;

  /** Metrics port: OTel if enabled, `NoopMetrics` otherwise. */
  abstract readonly metrics: MetricsPort;

  /** Exports pending spans, logs and metrics without shutting down the SDK (Lambda calls it at the end of each invocation). */
  abstract forceFlush(): Promise<void>;

  /** Exports what is pending and shuts down the SDK. */
  abstract shutdown(): Promise<void>;

  /**
   * Replaces the headers of every later OTLP export with those `OTEL_EXPORTER_OTLP_HEADERS` sets in `env`, for a
   * process whose secrets arrive after the SDK started (Lambda reads them on its first invocation).
   * @param env Environment with the secrets resolved.
   */
  abstract useExportHeaders(
    env: Readonly<Record<string, string | undefined>>,
  ): void;
}
