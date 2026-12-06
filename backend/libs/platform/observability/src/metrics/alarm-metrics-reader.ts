import {
  ConfigLoader,
  serviceConfigSchema,
  type ConfigEnv,
} from '@platform/config';
import type { Clock } from '@platform/kernel';
import { telemetryConfigSchema } from '../config/telemetry.config.ts';
import type { AlarmMetricsPort } from './alarm-metrics.port.ts';
import { EmbeddedAlarmMetrics } from './embedded-alarm-metrics.ts';
import { NoopAlarmMetrics } from './noop-alarm-metrics.ts';

/** Builds the alarm counters of a service from `ALARM_METRICS_ENABLED` and `SERVICE_NAME`. */
export class AlarmMetricsReader {
  private static readonly SCHEMA = serviceConfigSchema
    .pick({ SERVICE_NAME: true })
    .extend(telemetryConfigSchema.pick({ ALARM_METRICS_ENABLED: true }).shape);

  constructor(private readonly clock: Clock) {}

  /**
   * Validates the two variables against `env` and builds the counters.
   * @param env Environment variables.
   * @returns Embedded metric format lines on stdout when enabled; counters that go nowhere otherwise.
   * @throws ConfigValidationError (`PLATFORM.CONFIG.INVALID`) if a variable is missing or invalid.
   */
  read(env: ConfigEnv): AlarmMetricsPort {
    const settings = new ConfigLoader(env).load(AlarmMetricsReader.SCHEMA);
    return this.fromSettings(
      settings.SERVICE_NAME,
      settings.ALARM_METRICS_ENABLED,
    );
  }

  /**
   * Builds the counters from already validated values.
   * @param service Name of the service, the `Service` dimension.
   * @param enabled Whether the counters reach CloudWatch.
   * @returns Embedded metric format lines on stdout when enabled; counters that go nowhere otherwise.
   */
  fromSettings(service: string, enabled: boolean): AlarmMetricsPort {
    return enabled
      ? new EmbeddedAlarmMetrics(service, this.clock)
      : new NoopAlarmMetrics();
  }
}
