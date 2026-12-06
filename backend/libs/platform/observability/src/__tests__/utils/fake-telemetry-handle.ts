import { NoopMetrics } from '../../metrics/noop-metrics.ts';
import { TelemetryHandle } from '../../telemetry/telemetry-handle.ts';

/** SDK-less telemetry that counts shutdowns and flushes and keeps the export headers it is given, for tests. */
export class FakeTelemetryHandle extends TelemetryHandle {
  readonly metrics = new NoopMetrics();
  forceFlushCalls = 0;
  shutdownCalls = 0;
  exportHeaderEnvironments: Readonly<Record<string, string | undefined>>[] = [];

  constructor(readonly enabled: boolean) {
    super();
  }

  override forceFlush(): Promise<void> {
    this.forceFlushCalls += 1;
    return Promise.resolve();
  }

  override shutdown(): Promise<void> {
    this.shutdownCalls += 1;
    return Promise.resolve();
  }

  override useExportHeaders(
    env: Readonly<Record<string, string | undefined>>,
  ): void {
    this.exportHeaderEnvironments.push(env);
  }
}
