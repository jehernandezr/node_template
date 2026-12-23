/** Value of an event attribute; the store keeps every value as text. */
export type AttributeValue = string | number | boolean | null;

/**
 * Something that happened, many times a second: a heartbeat, a view, a play. `name` and the attribute keys are lower
 * case with digits, `_` (and `.` in the name), so they work as partition values and column keys.
 */
export interface AnalyticsEvent {
  readonly id: string;
  readonly name: string;
  readonly tenantId: string;
  readonly occurredAt: Date;
  readonly attributes: Readonly<Record<string, AttributeValue>>;
}
