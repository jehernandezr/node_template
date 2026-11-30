import type { SecretSource } from '@platform/config';
import type { AlarmMetricsPort } from '@platform/observability';
import type { ServiceBootstrapOptions } from '../bootstrap/service-bootstrap-options.js';

/** Options of `LambdaBootstrap.http`. */
export interface LambdaBootstrapOptions extends ServiceBootstrapOptions {
  /**
   * Reads the secrets that `SECRETS_MAP` names. Secrets Manager in the region of `AWS_REGION` by default, with a
   * client the bootstrap closes once they are read.
   */
  readonly secrets?: SecretSource;
  /**
   * Alarm counters for the 5xx answers of the API. Built from `ALARM_METRICS_ENABLED` and `SERVICE_NAME` of the
   * environment by default.
   */
  readonly alarmMetrics?: AlarmMetricsPort;
}
