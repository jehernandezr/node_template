import type { EventCount, EventCountQuery } from './event-count-query.ts';

/** Port to the analytical store that reads the event lake. */
export abstract class AnalyticsQueries {
  /**
   * Counts events per interval and, optionally, per attribute value.
   * @param query Name, tenant, range, interval and attribute.
   * @returns Rows ordered by bucket and group; buckets without events are absent.
   * @throws AnalyticsError `INVALID_QUERY`, or `QUERY_FAILED` when the store fails or runs out of time.
   */
  abstract count(query: EventCountQuery): Promise<readonly EventCount[]>;
}
