import { TelemetryShutdownHook } from '../telemetry-shutdown.hook.ts';
import { FakeTelemetryHandle } from '../../__tests__/utils/fake-telemetry-handle.ts';

describe('TelemetryShutdownHook', () => {
  it('shuts the telemetry down when the application shuts down', async () => {
    const telemetry = new FakeTelemetryHandle(true);

    await new TelemetryShutdownHook(telemetry).onApplicationShutdown();

    expect(telemetry.shutdownCalls).toBe(1);
  });
});
