import { PlatformErrorCode } from '@contracts/platform';
import { FailureKind, HealthState } from '@platform/kernel';
import {
  ContainerRuntime,
  Eventually,
  FixedClock,
  ToxiproxyServer,
} from '@platform/kernel/test-utils';
import type { Valkey } from 'iovalkey';
import { ValkeyCircuit } from '../valkey-circuit.ts';
import { ValkeyCommand } from '../valkey-command.enum.ts';
import { ValkeyCommandExecutor } from '../valkey-command-executor.ts';
import { ValkeyErrorTranslator } from '../valkey-error-translator.ts';
import { ValkeyHealthIndicator } from '../valkey-health-indicator.ts';
import { ValkeyUnavailableError } from '../valkey-unavailable.error.ts';
import { ValkeyTestServer } from './utils/index.ts';

jest.setTimeout(120_000);

const PREFIX = 'failures';
const PROXY = 'valkey';
const SLOWER_THAN_DEADLINE_MS = ValkeyCircuit.DEFAULTS.deadlineMs * 3;
const FAST_FAILURE_MS = 50;
const RECOVERY_MS = 30_000;

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('Valkey adapters through a faulty link', () => {
  const server = new ValkeyTestServer(PREFIX);
  const toxiproxy = new ToxiproxyServer();
  let client: Valkey;

  const executorWith = (circuit: ValkeyCircuit) =>
    new ValkeyCommandExecutor(client, new ValkeyErrorTranslator(), circuit);
  const executor = () => executorWith(new ValkeyCircuit(new FixedClock()));

  beforeAll(async () => {
    await server.start();
    await toxiproxy.start();
    client = await server.connect(
      await toxiproxy.proxy(PROXY, { host: server.host, port: server.port }),
    );
    client.on('error', () => undefined);
  }, 300_000);

  afterEach(() => toxiproxy.restore());

  afterAll(async () => {
    await server.stop();
    await toxiproxy.stop();
  });

  it('fails a reply slower than the deadline as a timeout and reports Valkey degraded', async () => {
    await toxiproxy.slow(PROXY, SLOWER_THAN_DEADLINE_MS);

    await expect(executor().run(ValkeyCommand.Ping, [])).rejects.toMatchObject({
      code: PlatformErrorCode.DependencyUnavailable,
      failureKind: FailureKind.Timeout,
    });
    await expect(
      new ValkeyHealthIndicator(executor()).check(),
    ).resolves.toMatchObject({ state: HealthState.Degraded });
  });

  it('opens the circuit after consecutive failures in an outage, so the next command fails at once', async () => {
    await toxiproxy.cut(PROXY);
    const circuit = new ValkeyCircuit(new FixedClock());
    const failing = executorWith(circuit);
    for (
      let attempt = 0;
      attempt < ValkeyCircuit.DEFAULTS.consecutiveFailures;
      attempt += 1
    ) {
      await failing.run(ValkeyCommand.Ping, []).catch(() => undefined);
    }

    const startedAt = performance.now();
    const refused = failing.run(ValkeyCommand.Ping, []);

    await expect(refused).rejects.toBeInstanceOf(ValkeyUnavailableError);
    expect(circuit.open).toBe(true);
    expect(performance.now() - startedAt).toBeLessThan(FAST_FAILURE_MS);
  });

  it('answers again once the link is back', async () => {
    await toxiproxy.cut(PROXY);
    await expect(
      new ValkeyHealthIndicator(executor()).check(),
    ).resolves.toMatchObject({ state: HealthState.Degraded });

    await toxiproxy.restore();

    await Eventually.until(
      async () =>
        (await new ValkeyHealthIndicator(executor()).check()).state ===
        HealthState.Up,
      RECOVERY_MS,
    );
  });
});
