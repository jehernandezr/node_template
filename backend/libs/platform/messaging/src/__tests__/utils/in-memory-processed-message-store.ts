import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import type { Clock, IdGenerator } from '@platform/kernel';
import { InMemoryIdempotencyStore } from '@platform/primitives';
import type {
  ProcessedMessage,
  ProcessedMessageStore,
} from '../../dispatch/processed-message-store.ts';

/** In-memory double of `ProcessedMessageStore`: `InMemoryIdempotencyStore` that also purges old messages. */
export class InMemoryProcessedMessageStore
  extends InMemoryIdempotencyStore<ProcessedMessage>
  implements ProcessedMessageStore
{
  constructor(
    clock: Clock = new FixedClock(),
    ids: IdGenerator = new SequentialIdGenerator(),
  ) {
    super(clock, ids);
  }

  /**
   * Deletes the messages finished before `before`.
   * @param before Instant the completion must predate.
   * @returns How many were removed.
   */
  purgeCompleted(before: Date): Promise<number> {
    return Promise.resolve(
      this.removeCompleted((result) => result.processedAt < before.getTime()),
    );
  }
}
