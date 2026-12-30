import { ContainerRuntime } from '@platform/kernel/test-utils';
import {
  ServiceDefinitionBuilder,
  ServiceTestApp,
  ServiceTestServers,
} from '../../../__tests__/utils/index.ts';
import { HealthRoute } from '../../health/health-endpoints.controller.ts';
import { runtimeProbeContract } from '../../runtime/__tests__/utils/index.ts';
import { HttpApplicationConfigurer } from '../http-application-configurer.ts';
import { TerminationSignal } from '../termination-signal.enum.ts';
import { RecordingTerminationTarget } from './utils/recording-termination-target.ts';
import {
  SlowRequestGate,
  SlowRequestModule,
  SlowRequestRoute,
} from './utils/slow-request.module.ts';

jest.setTimeout(240_000);

const runtime = new ContainerRuntime(process.env);
const IN_FLIGHT = 3;
const REFUSAL_CHECKS = 50;
const REFUSAL_PAUSE_MS = 100;

/** Whether the server stops accepting connections within the checks. */
async function refusedWithin(url: string): Promise<boolean> {
  for (let check = 0; check < REFUSAL_CHECKS; check++) {
    try {
      await fetch(url);
    } catch {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, REFUSAL_PAUSE_MS));
  }
  return false;
}

/** Leaves the HTTP application as Nest creates it: the probe service has no HTTP contract. */
class PlainHttpSetup extends HttpApplicationConfigurer {
  override configure(): Promise<void> {
    return Promise.resolve();
  }
}

runtime.describeIfAvailable('Shutdown of an HTTP service on SIGTERM', () => {
  const termination = new RecordingTerminationTarget();
  const app = new ServiceTestApp({
    definition: ServiceDefinitionBuilder.aDefinition(
      runtimeProbeContract.service,
    )
      .with({ contract: runtimeProbeContract, rootModule: SlowRequestModule })
      .build(),
    servers: new ServiceTestServers(runtimeProbeContract.service),
    configurer: new PlainHttpSetup(),
    termination,
  });

  beforeAll(() => app.start());

  afterAll(() => app.stop());

  it('finishes the requests in flight, database included, and refuses new ones', async () => {
    const url = `${app.baseUrl()}/${SlowRequestRoute.Base}`;
    const inFlight = Array.from({ length: IN_FLIGHT }, () =>
      fetch(url).then(async (response) => ({
        status: response.status,
        body: (await response.json()) as unknown,
      })),
    );
    const gate = app.get(SlowRequestGate);
    await gate.held(IN_FLIGHT);

    termination.send(TerminationSignal.Terminate);
    expect(
      await refusedWithin(
        `${app.baseUrl()}/${HealthRoute.Base}/${HealthRoute.Live}`,
      ),
    ).toBe(true);
    gate.open();

    expect(await Promise.all(inFlight)).toEqual(
      Array.from({ length: IN_FLIGHT }, () => ({
        status: 200,
        body: { one: 1 },
      })),
    );
    await app.service().stop();
    expect(termination.kills).toEqual([TerminationSignal.Terminate]);
    expect(termination.exits).toEqual([]);
  });
});
