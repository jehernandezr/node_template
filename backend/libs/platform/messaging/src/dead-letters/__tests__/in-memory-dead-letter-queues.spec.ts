import { DeadLetterLimits } from '@contracts/platform';
import { InMemoryDeadLetterQueues } from '../in-memory-dead-letter-queues.ts';

const message = (n: number) => ({
  messageId: `m-${n}`,
  type: 'tasks.task.updated.v1',
  error: 'SMTP timeout',
  errorCode: null,
  receiveCount: 5,
  sentAt: '2026-11-10T08:00:00.000Z',
});

describe('InMemoryDeadLetterQueues', () => {
  it('has no queues until a test holds messages', async () => {
    expect(await new InMemoryDeadLetterQueues().list()).toEqual({ queues: [] });
  });

  it('lists, peeks at most the limit and redrives a queue', async () => {
    const queues = new InMemoryDeadLetterQueues()
      .hold('reports-work')
      .hold(
        'notifications-events',
        ...Array.from({ length: DeadLetterLimits.maxPeeked + 1 }, (_, n) =>
          message(n),
        ),
      );

    expect(await queues.list()).toEqual({
      queues: [
        { queue: 'notifications-events', messages: 11 },
        { queue: 'reports-work', messages: 0 },
      ],
    });
    expect((await queues.peek('notifications-events'))?.messages).toHaveLength(
      DeadLetterLimits.maxPeeked,
    );
    expect(await queues.redrive('notifications-events')).toEqual({
      queue: 'notifications-events',
      moved: 11,
    });
    expect((await queues.peek('notifications-events'))?.messages).toEqual([]);
  });

  it('answers null for a queue that does not exist', async () => {
    const queues = new InMemoryDeadLetterQueues();

    expect(await queues.peek('missing')).toBeNull();
    expect(await queues.redrive('missing')).toBeNull();
  });
});
