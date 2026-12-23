import { FixedClock } from '@platform/kernel/test-utils';
import type { AnalyticsEvent, AttributeValue } from '../../analytics-event.ts';

/** Heartbeats of a player, by default at the instant of `FixedClock`. */
export class AnalyticsEventSamples {
  static readonly TENANT = 'tenant-a';

  /**
   * A heartbeat.
   * @param id Its id.
   * @param offsetMs Time after the start of `FixedClock`.
   * @param attributes Its attributes.
   * @param tenantId Its tenant.
   * @returns The event.
   */
  static heartbeat(
    id: string,
    offsetMs = 0,
    attributes: Record<string, AttributeValue> = { game: 'chess' },
    tenantId = AnalyticsEventSamples.TENANT,
  ): AnalyticsEvent {
    return {
      id,
      name: 'player.heartbeat',
      tenantId,
      occurredAt: new Date(new FixedClock().now().getTime() + offsetMs),
      attributes,
    };
  }
}
