import { BillingCommand, UsageMetric } from '@contracts/billing';
import type { CommandDefinition } from '@contracts/platform';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RecordingMessageBus } from '@platform/messaging/test-utils';
import type { MessageInput, SendOptions } from '@platform/messaging';
import {
  Redactor,
  RequestContextStore,
  Tracing,
} from '@platform/observability';
import { BufferedUsageRecorder } from '../buffered-usage-recorder.ts';
import { InMemoryUsageCounterStore } from '../in-memory-usage-counter-store.ts';
import { UsageFlushJob } from '../usage-flush.job.ts';
import { UsageWindowClock } from '../usage-window-clock.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

const ids = new SequentialIdGenerator();

const TENANT_A = ids.next().toString();
const TENANT_B = ids.next().toString();
const MINUTE = 60_000;

/** Bus that goes down for one tenant, like a shard that does not respond. */
class FailingFor extends RecordingMessageBus {
  constructor(
    transactions: InMemoryTransactionManager,
    private readonly tenantId: string,
  ) {
    super(transactions);
  }

  override send<M extends CommandDefinition>(
    command: M,
    data: MessageInput<M>,
    options?: SendOptions,
  ) {
    if (options?.tenantId === this.tenantId) {
      return Promise.reject(new Error('shard unavailable'));
    }
    return super.send(command, data, options);
  }
}

const WINDOW_START = new FixedClock().now().toISOString();

const setup = (failingTenant?: string) => {
  const clock = new FixedClock();
  clock.advance(30_000);
  const transactions = new InMemoryTransactionManager();
  const bus =
    failingTenant === undefined
      ? new RecordingMessageBus(transactions)
      : new FailingFor(transactions, failingTenant);
  const counters = new InMemoryUsageCounterStore();
  const windows = new UsageWindowClock(clock);
  const job = new UsageFlushJob({
    service: 'tasks',
    counters,
    windows,
    bus,
    transactions,
    context: new RequestContextStore(new Tracing(new Redactor())),
    logger: new RecordingLogger(),
  });
  return {
    bus,
    clock,
    counters,
    job,
    recorder: new BufferedUsageRecorder(counters, windows),
  };
};

describe('UsageFlushJob', () => {
  it('sends one usage command per tenant for a closed window, keyed by service, tenant, metric and window', async () => {
    const { bus, clock, job, recorder } = setup();
    await recorder.record(TENANT_A, UsageMetric.ApiCalls);
    await recorder.record(TENANT_A, UsageMetric.ApiCalls);
    await recorder.record(TENANT_B, UsageMetric.ApiCalls);
    clock.advance(2 * MINUTE);

    await job.run();

    expect(bus.messages).toEqual([
      {
        type: BillingCommand.RecordUsage,
        tenantId: TENANT_A,
        data: {
          tenantId: TENANT_A,
          records: [
            {
              metric: UsageMetric.ApiCalls,
              quantity: 2,
              windowStart: WINDOW_START,
              key: `tasks:${TENANT_A}:api_calls:${WINDOW_START}`,
            },
          ],
        },
      },
      expect.objectContaining({
        tenantId: TENANT_B,
        data: expect.objectContaining({
          records: [expect.objectContaining({ quantity: 1 })],
        }),
      }),
    ]);
  });

  it('sends a window once: the next run finds nothing pending', async () => {
    const { bus, clock, job, recorder } = setup();
    await recorder.record(TENANT_A, UsageMetric.ApiCalls);
    clock.advance(2 * MINUTE);

    await job.run();
    await job.run();

    expect(bus.messages).toHaveLength(1);
  });

  it('waits one more minute before sending the window that just closed', async () => {
    const { bus, clock, job, recorder } = setup();
    await recorder.record(TENANT_A, UsageMetric.ApiCalls);
    clock.advance(MINUTE);

    await job.run();

    expect(bus.messages).toEqual([]);
  });

  it('keeps the window for the next run when a tenant could not be sent', async () => {
    const { bus, clock, counters, job, recorder } = setup(TENANT_B);
    await recorder.record(TENANT_A, UsageMetric.ApiCalls);
    await recorder.record(TENANT_B, UsageMetric.ApiCalls);
    clock.advance(2 * MINUTE);

    await job.run();

    expect(bus.messages.map((message) => message.tenantId)).toEqual([TENANT_A]);
    await expect(counters.pending(clock.now())).resolves.toHaveLength(1);
  });
});
