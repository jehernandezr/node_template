import type { EventInterval } from './event-interval.enum.ts';

/** Count the events of one name and tenant in `[from, to)`, per interval and, optionally, per attribute value. */
export interface EventCountQuery {
  readonly name: string;
  readonly tenantId: string;
  readonly from: Date;
  readonly to: Date;
  readonly interval: EventInterval;
  readonly groupBy: string | null;
}

/** One row of a count: the start of its interval, the attribute value (or `null`) and how many events. */
export interface EventCount {
  readonly bucket: Date;
  readonly group: string | null;
  readonly count: number;
}
