import type {
  DeadLetteredMessages,
  DeadLetterQueueList,
  DeadLetterRedrive,
} from '@contracts/platform';

/**
 * Port over the dead-letter queues of the region: lists them, reads their first messages without taking them out and
 * moves their messages back to the source queue. `InMemoryDeadLetterQueues` serves a runtime without a broker and
 * `SqsDeadLetterQueues` (`@platform/adapters-aws`) the SQS queues.
 */
export abstract class DeadLetterQueues {
  /**
   * Every dead-letter queue with its approximate message count.
   * @returns The queues, by name.
   */
  abstract list(): Promise<DeadLetterQueueList>;

  /**
   * The first messages of a queue, which stay in it.
   * @param queue Logical name of the dead-letter queue.
   * @returns At most `DeadLetterLimits.maxPeeked` messages, or `null` when the queue does not exist.
   */
  abstract peek(queue: string): Promise<DeadLetteredMessages | null>;

  /**
   * Starts moving every message of a queue back to its source queue.
   * @param queue Logical name of the dead-letter queue.
   * @returns How many messages the move started with, or `null` when the queue does not exist.
   */
  abstract redrive(queue: string): Promise<DeadLetterRedrive | null>;
}
