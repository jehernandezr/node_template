import {
  DeadLetterLimits,
  type DeadLetteredMessage,
  type DeadLetteredMessages,
  type DeadLetterQueueList,
  type DeadLetterRedrive,
} from '@contracts/platform';
import { DeadLetterQueues } from './dead-letter-queues.ts';

/**
 * `DeadLetterQueues` in memory: a runtime without a broker has none, and a test fills the queues it needs with
 * `hold`. A redrive empties the queue.
 */
export class InMemoryDeadLetterQueues extends DeadLetterQueues {
  private readonly queues = new Map<string, DeadLetteredMessage[]>();

  /**
   * Puts messages in a queue, creating it when it does not exist.
   * @param queue Logical name of the queue.
   * @param messages Messages to hold.
   * @returns This store, to chain.
   */
  hold(queue: string, ...messages: DeadLetteredMessage[]): this {
    this.queues.set(queue, [...(this.queues.get(queue) ?? []), ...messages]);
    return this;
  }

  /** {@inheritDoc DeadLetterQueues.list} */
  override async list(): Promise<DeadLetterQueueList> {
    return {
      queues: [...this.queues]
        .map(([queue, messages]) => ({ queue, messages: messages.length }))
        .sort((a, b) => a.queue.localeCompare(b.queue)),
    };
  }

  /** {@inheritDoc DeadLetterQueues.peek} */
  override async peek(queue: string): Promise<DeadLetteredMessages | null> {
    const messages = this.queues.get(queue);
    return messages === undefined
      ? null
      : { queue, messages: messages.slice(0, DeadLetterLimits.maxPeeked) };
  }

  /** {@inheritDoc DeadLetterQueues.redrive} */
  override async redrive(queue: string): Promise<DeadLetterRedrive | null> {
    const messages = this.queues.get(queue);
    if (messages === undefined) {
      return null;
    }
    this.queues.set(queue, []);
    return { queue, moved: messages.length };
  }
}
