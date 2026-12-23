import { AnalyticsQueries } from './analytics-queries.ts';
import { EventBatches } from './event-batches.ts';
import type { EventCount, EventCountQuery } from './event-count-query.ts';
import { EventInterval } from './event-interval.enum.ts';
import type { InMemoryEventLake } from './in-memory-event-lake.ts';

/** `AnalyticsQueries` that reads the files of an `InMemoryEventLake` as the analytical table would. */
export class InMemoryAnalyticsQueries extends AnalyticsQueries {
  /**
   * @param lake The lake to read.
   */
  constructor(private readonly lake: InMemoryEventLake) {
    super();
  }

  override async count(query: EventCountQuery): Promise<readonly EventCount[]> {
    EventBatches.checkQuery(query);
    const prefix = `${EventBatches.ROOT}/name=${query.name}/`;
    const counts = new Map<string, EventCount>();
    for (const [key, body] of this.lake.contents()) {
      if (!key.startsWith(prefix)) {
        continue;
      }
      for (const event of EventBatches.decode(query.name, body)) {
        if (
          event.tenantId !== query.tenantId ||
          event.occurredAt < query.from ||
          event.occurredAt >= query.to
        ) {
          continue;
        }
        const bucket = InMemoryAnalyticsQueries.bucketOf(
          event.occurredAt,
          query.interval,
        );
        const raw =
          query.groupBy === null ? null : event.attributes[query.groupBy];
        const group = raw === undefined || raw === null ? null : String(raw);
        const id = `${bucket.toISOString()}|${group ?? ''}`;
        const current = counts.get(id);
        counts.set(id, { bucket, group, count: (current?.count ?? 0) + 1 });
      }
    }
    return [...counts.values()].sort(
      (a, b) =>
        a.bucket.getTime() - b.bucket.getTime() ||
        (a.group ?? '').localeCompare(b.group ?? ''),
    );
  }

  private static bucketOf(at: Date, interval: EventInterval): Date {
    const iso = at.toISOString();
    return new Date(
      interval === EventInterval.Hour
        ? `${iso.slice(0, 13)}:00:00.000Z`
        : `${iso.slice(0, 10)}T00:00:00.000Z`,
    );
  }
}
