import type { IdGenerator } from '@platform/kernel';
import type { AnalyticsEvent } from './analytics-event.ts';
import { EventBatches } from './event-batches.ts';
import type { EventBatchWriter } from './event-batch-writer.ts';

/**
 * Buffers events in the process and writes them to the lake in batches, one file per name and day, so the lake gets
 * a few large files instead of one object per event. It flushes when `maxEvents` are buffered and when asked, and a
 * batch the lake refused stays buffered for the next flush.
 */
export class EventRecorder {
  private buffered: AnalyticsEvent[] = [];

  /**
   * @param writer The lake.
   * @param ids Ids of the batches.
   * @param maxEvents Events that trigger a flush.
   */
  constructor(
    private readonly writer: EventBatchWriter,
    private readonly ids: IdGenerator,
    private readonly maxEvents = 500,
  ) {}

  /**
   * Buffers an event and flushes once the buffer is full.
   * @param event The event.
   * @throws AnalyticsError `INVALID_EVENT`, or `STORE_UNAVAILABLE` from a flush.
   */
  async record(event: AnalyticsEvent): Promise<void> {
    EventBatches.check(event);
    this.buffered.push(event);
    if (this.buffered.length >= this.maxEvents) {
      await this.flush();
    }
  }

  /**
   * Writes every buffered event, one batch per name and day.
   * @returns How many events were written.
   * @throws AnalyticsError `STORE_UNAVAILABLE`; the batches not written stay buffered.
   */
  async flush(): Promise<number> {
    const pending = this.buffered;
    this.buffered = [];
    const partitions = new Map<string, AnalyticsEvent[]>();
    for (const event of pending) {
      const partition = EventBatches.partitionOf(event);
      partitions.set(partition, [...(partitions.get(partition) ?? []), event]);
    }
    let written = 0;
    const left: AnalyticsEvent[] = [];
    let failure: unknown = null;
    for (const [partition, events] of partitions) {
      if (failure !== null) {
        left.push(...events);
        continue;
      }
      try {
        await this.writer.write(
          EventBatches.keyOf(partition, this.ids.next().toString()),
          EventBatches.encode(events),
        );
        written += events.length;
      } catch (error) {
        failure = error;
        left.push(...events);
      }
    }
    this.buffered = [...left, ...this.buffered];
    if (failure !== null) {
      throw failure;
    }
    return written;
  }

  /**
   * Events waiting for a flush.
   * @returns How many.
   */
  pending(): number {
    return this.buffered.length;
  }
}
