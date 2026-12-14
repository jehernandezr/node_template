import { UsageMetric } from '@contracts/billing';
import type { ServiceAccountActor, UserActor } from '@platform/auth';
import { TestActors } from '@platform/auth/test-utils';
import { HttpRequestKey } from '@platform/http/nest';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { lastValueFrom, of } from 'rxjs';
import { BufferedUsageRecorder } from '../../buffered-usage-recorder.ts';
import { InMemoryUsageCounterStore } from '../../in-memory-usage-counter-store.ts';
import { UsageCounterStore } from '../../usage-counter-store.ts';
import { UsageWindowClock } from '../../usage-window-clock.ts';
import { ApiCallMeteringInterceptor } from '../api-call-metering.interceptor.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const ids = new SequentialIdGenerator();

const TENANT = ids.next().toString();
const serviceAccount = TestActors.serviceAccount(TENANT);
const user = TestActors.user(TENANT);

class UnreachableCounters extends InMemoryUsageCounterStore {
  override async add(): Promise<void> {
    throw new Error('valkey unreachable');
  }
}

const contextOf = (actor: ServiceAccountActor | UserActor) => ({
  switchToHttp: () => ({
    getRequest: () => ({ [HttpRequestKey.Call]: { actor } }),
  }),
});

const setup = (
  counters: UsageCounterStore = new InMemoryUsageCounterStore(),
) => {
  const clock = new FixedClock();
  clock.advance(30_000);
  return {
    counters,
    clock,
    interceptor: new ApiCallMeteringInterceptor(
      new BufferedUsageRecorder(counters, new UsageWindowClock(clock)),
      new RecordingLogger(),
    ),
  };
};

describe('ApiCallMeteringInterceptor', () => {
  it('counts one api call for each request of a service account', async () => {
    const { clock, counters, interceptor } = setup();

    await lastValueFrom(
      interceptor.intercept(contextOf(serviceAccount) as never, {
        handle: () => of('done'),
      }),
    );

    await expect(
      counters.pending(new Date(clock.now().getTime() + 60_000)),
    ).resolves.toEqual([
      {
        start: new FixedClock().now(),
        counts: [
          { tenantId: TENANT, metric: UsageMetric.ApiCalls, quantity: 1 },
        ],
      },
    ]);
  });

  it('does not count the requests of a person', async () => {
    const { clock, counters, interceptor } = setup();

    await lastValueFrom(
      interceptor.intercept(contextOf(user) as never, {
        handle: () => of('done'),
      }),
    );

    await expect(
      counters.pending(new Date(clock.now().getTime() + 60_000)),
    ).resolves.toEqual([]);
  });

  it('answers the request even when the counters cannot be reached', async () => {
    const { interceptor } = setup(new UnreachableCounters());

    await expect(
      lastValueFrom(
        interceptor.intercept(contextOf(serviceAccount) as never, {
          handle: () => of('done'),
        }),
      ),
    ).resolves.toBe('done');
  });
});
