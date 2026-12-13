import {
  Eventually,
  InMemoryTransactionManager,
} from '@platform/kernel/test-utils';
import {
  FixedTraceContextRestorer,
  RecordingLogger,
} from '@platform/observability/test-utils';
import { defineEvent } from '@contracts/platform';
import {
  SystemClock,
  SystemRandomSource,
  UuidV7IdGenerator,
} from '@platform/kernel';
import { BackoffStrategy, RetryPolicy } from '@platform/primitives';
import { NoopMetrics } from '@platform/observability';
import { InProcessJobLock, JobRunner } from '@platform/scheduling';
import { z } from 'zod';
import {
  InMemoryOutboxStore,
  RecordingEnvelopePublisher,
} from '../../__tests__/utils/index.ts';
import { OutboxMessageBus } from '../../bus/outbox-message-bus.ts';
import { OutboxRelay } from '../../outbox/outbox-relay.ts';
import { QueueDef } from '../../topology/queue-def.ts';
import { Route } from '../../topology/route.ts';
import { TopicDef } from '../../topology/topic-def.ts';
import { Topology } from '../../topology/topology.ts';
import { SingleRelayScope } from '../../relay/single-relay-scope.ts';
import { MessagingJob } from '../messaging-job.enum.ts';
import { OutboxRelayJob } from '../outbox-relay-job.ts';

const events = new TopicDef('user-events');

const UserRegistered = defineEvent({
  type: 'tests.user.registered.v1',
  payload: z.object({ userId: z.string().min(1) }),
  description: 'A user was registered.',
});

describe('OutboxRelayJob woken by a commit', () => {
  let runner: JobRunner | undefined;

  afterEach(async () => {
    await runner?.stop(0);
    runner = undefined;
  });

  it('publishes right after the commit without waiting for the interval', async () => {
    const clock = new SystemClock();
    const random = new SystemRandomSource();
    const transactions = new InMemoryTransactionManager();
    const store = new InMemoryOutboxStore({ clock, transactions });
    const publisher = new RecordingEnvelopePublisher();
    const topology = new Topology({
      topics: [events],
      queues: [
        new QueueDef('notifications')
          .subscribesTo(events)
          .deadLetter({ maxReceiveCount: 5 }),
      ],
      routes: [Route.event(UserRegistered).to(events)],
    });
    const relay = new OutboxRelay({
      ids: new UuidV7IdGenerator(new SystemClock(), new SystemRandomSource()),
      store,
      publisher,
      topology,
      retryPolicy: new RetryPolicy(3, 1_000, 60_000, BackoffStrategy.None),
      clock,
      random,
    });
    const instance = new JobRunner(
      clock,
      random,
      new InProcessJobLock(clock, random),
      new RecordingLogger(),
      new NoopMetrics(),
    );
    runner = instance;
    instance.register(new OutboxRelayJob(relay, new SingleRelayScope()));
    instance.start();
    const bus = new OutboxMessageBus({
      ids: new UuidV7IdGenerator(new SystemClock(), new SystemRandomSource()),
      topology,
      writer: store,
      transactions,
      source: '/services/users',
      clock,
      restorer: new FixedTraceContextRestorer(),
      onCommitted: () => instance.trigger(MessagingJob.OutboxRelay),
    });

    await transactions.runInTransaction(async () => {
      await bus.publish(UserRegistered, { userId: 'u-1' });
      expect(publisher.published).toEqual([]);
    });

    await Eventually.until(() => publisher.published.length === 1, 500);
    expect(publisher.published[0]?.envelope).toEqual(
      expect.objectContaining({
        type: UserRegistered.type,
        data: { userId: 'u-1' },
      }),
    );
  });
});
