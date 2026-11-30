import { ConfigSection, envBoolean, envNumber } from '@platform/config';
import { z } from 'zod';

/**
 * The `OTEL_EXPORTER_OTLP_*` variables (endpoint, headers, protocol) are not
 * here: the OTLP exporters read them from the environment with the rules of the
 * standard, and a second read could interpret them differently.
 */
export const telemetryConfigSchema = z.object({
  /** Turns off the OpenTelemetry SDK: no OTLP traces, metrics or logs are exported. */
  OTEL_SDK_DISABLED: envBoolean().default(false),
  /** Metrics export interval, in milliseconds. */
  OTEL_METRIC_EXPORT_INTERVAL: envNumber({ min: 1000 }).default(60_000),
  /**
   * Share of new traces that are kept, from 0 to 1, for the `parentbased_traceidratio` head sampler: a trace with a
   * sampled parent follows its parent. Logs and metrics are not sampled.
   */
  OTEL_TRACES_SAMPLER_ARG: envNumber({ min: 0, max: 1 }).default(1),
  /**
   * Writes the counters that CloudWatch alarms watch, such as sagas awaiting intervention, as embedded metric format
   * lines on stdout. On in AWS, where stdout reaches CloudWatch Logs.
   */
  ALARM_METRICS_ENABLED: envBoolean().default(false),
});

export type TelemetrySettings = z.infer<typeof telemetryConfigSchema>;

export const TelemetryConfig = new ConfigSection<TelemetrySettings>(
  'telemetry',
  telemetryConfigSchema,
);
