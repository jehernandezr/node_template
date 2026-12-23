import type { AnalyticsEvent } from './analytics-event.ts';
import type { EventCountQuery } from './event-count-query.ts';
import { AnalyticsError } from './errors/analytics-error.ts';

const NAME = /^[a-z][a-z0-9_.]{1,63}$/;
const KEY = /^[a-z][a-z0-9_]{0,63}$/;
const MAX_ATTRIBUTES = 32;

/** One stored line of a batch: snake case fields and every attribute as text, as the table reads it. */
interface EventLine {
  readonly id: string;
  readonly tenant_id: string;
  readonly occurred_at: string;
  readonly attributes: Record<string, string | null>;
}

/**
 * The layout of the event lake: a batch is a newline-delimited JSON file of the events of one name and UTC day, under
 * `events/name=<name>/dt=<yyyy-mm-dd>/<batch id>.ndjson`, partitions an analytical table projects without crawling.
 */
export class EventBatches {
  static readonly ROOT = 'events';

  /**
   * Checks an event: its name, its attribute keys (at most 32) and its time.
   * @param event The event.
   * @throws AnalyticsError `INVALID_EVENT`.
   */
  static check(event: AnalyticsEvent): void {
    if (!NAME.test(event.name)) {
      throw AnalyticsError.invalidEvent(
        event.name,
        'name must be lower case letters, digits, _ or .',
      );
    }
    const keys = Object.keys(event.attributes);
    if (keys.length > MAX_ATTRIBUTES || !keys.every((key) => KEY.test(key))) {
      throw AnalyticsError.invalidEvent(
        event.name,
        'at most 32 attributes with lower case keys',
      );
    }
    if (Number.isNaN(event.occurredAt.getTime())) {
      throw AnalyticsError.invalidEvent(event.name, 'occurredAt is not a date');
    }
  }

  /**
   * Checks a query: a known attribute key, if any, and a range that is not empty.
   * @param query The query.
   * @throws AnalyticsError `INVALID_QUERY`.
   */
  static checkQuery(query: EventCountQuery): void {
    if (!NAME.test(query.name)) {
      throw AnalyticsError.invalidQuery(
        `event name ${query.name} is not valid`,
      );
    }
    if (query.groupBy !== null && !KEY.test(query.groupBy)) {
      throw AnalyticsError.invalidQuery(
        `attribute ${query.groupBy} is not valid`,
      );
    }
    if (!(query.from < query.to)) {
      throw AnalyticsError.invalidQuery('from must be before to');
    }
  }

  /**
   * The partition of an event: its name and UTC day.
   * @param event The event.
   * @returns The folder its batch goes in, without the trailing `/`.
   */
  static partitionOf(event: AnalyticsEvent): string {
    return `${EventBatches.ROOT}/name=${event.name}/dt=${event.occurredAt.toISOString().slice(0, 10)}`;
  }

  /**
   * Names a batch file inside its partition, so a retried flush with the same id replaces it.
   * @param partition Folder from `partitionOf`.
   * @param batchId Id of the batch.
   * @returns The key.
   */
  static keyOf(partition: string, batchId: string): string {
    return `${partition}/${batchId}.ndjson`;
  }

  /**
   * Writes events as a batch file.
   * @param events Events of one partition.
   * @returns The file's text.
   */
  static encode(events: readonly AnalyticsEvent[]): string {
    return events
      .map((event) => {
        const line: EventLine = {
          id: event.id,
          tenant_id: event.tenantId,
          occurred_at: event.occurredAt.toISOString(),
          attributes: Object.fromEntries(
            Object.entries(event.attributes).map(([key, value]) => [
              key,
              value === null ? null : String(value),
            ]),
          ),
        };
        return JSON.stringify(line);
      })
      .join('\n')
      .concat('\n');
  }

  /**
   * Reads a batch file back.
   * @param name Name of the events, from the partition.
   * @param text The file's text.
   * @returns The events, with every attribute as text.
   */
  static decode(name: string, text: string): AnalyticsEvent[] {
    return text
      .split('\n')
      .filter((line) => line.length > 0)
      .map((line) => {
        const parsed = JSON.parse(line) as EventLine;
        return {
          id: parsed.id,
          name,
          tenantId: parsed.tenant_id,
          occurredAt: new Date(parsed.occurred_at),
          attributes: parsed.attributes,
        };
      });
  }
}
