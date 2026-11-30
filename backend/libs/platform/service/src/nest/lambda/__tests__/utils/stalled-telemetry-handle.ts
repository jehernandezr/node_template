import { FakeTelemetryHandle } from '@platform/observability/test-utils';

/** Telemetry whose flush never settles, as with an OTLP endpoint that never answers. */
export class StalledTelemetryHandle extends FakeTelemetryHandle {
  constructor() {
    super(true);
  }

  /**
   * Counts the flush and returns a promise that never settles.
   * @returns A promise that stays pending.
   */
  override forceFlush(): Promise<void> {
    super.forceFlush();
    return new Promise<void>(() => undefined);
  }
}
