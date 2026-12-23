import { DurationMs } from '@platform/kernel';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { EventInterval } from '../event-interval.enum.ts';
import { EventRecorder } from '../event-recorder.ts';
import { AnalyticsErrorCode } from '../errors/analytics-error-code.enum.ts';
import { InMemoryAnalyticsQueries } from '../in-memory-analytics-queries.ts';
import { InMemoryEventLake } from '../in-memory-event-lake.ts';
import { AnalyticsEventSamples } from './utils/index.ts';

describe('InMemoryAnalyticsQueries', () => {
  const start = new FixedClock().now();
  let queries: InMemoryAnalyticsQueries;

  beforeEach(async () => {
    const lake = new InMemoryEventLake();
    const recorder = new EventRecorder(lake, new SequentialIdGenerator());
    for (const event of [
      AnalyticsEventSamples.heartbeat('a', 0, { game: 'chess' }),
      AnalyticsEventSamples.heartbeat('b', DurationMs.Minute, {
        game: 'chess',
      }),
      AnalyticsEventSamples.heartbeat('c', DurationMs.Minute, {
        game: 'go',
        level: 3,
      }),
      AnalyticsEventSamples.heartbeat('d', DurationMs.Hour, {}),
      AnalyticsEventSamples.heartbeat('e', DurationMs.Day, { game: 'go' }),
      AnalyticsEventSamples.heartbeat('f', 0, { game: 'chess' }, 'tenant-b'),
    ]) {
      await recorder.record(event);
    }
    await recorder.flush();
    queries = new InMemoryAnalyticsQueries(lake);
  });

  it('counts a tenant per hour and attribute value inside the range, end excluded', async () => {
    const rows = await queries.count({
      name: 'player.heartbeat',
      tenantId: AnalyticsEventSamples.TENANT,
      from: start,
      to: new Date(start.getTime() + DurationMs.Day),
      interval: EventInterval.Hour,
      groupBy: 'game',
    });

    expect(rows).toEqual([
      { bucket: start, group: 'chess', count: 2 },
      { bucket: start, group: 'go', count: 1 },
      {
        bucket: new Date(start.getTime() + DurationMs.Hour),
        group: null,
        count: 1,
      },
    ]);
  });

  it('counts per day without grouping', async () => {
    const rows = await queries.count({
      name: 'player.heartbeat',
      tenantId: AnalyticsEventSamples.TENANT,
      from: start,
      to: new Date(start.getTime() + 2 * DurationMs.Day),
      interval: EventInterval.Day,
      groupBy: null,
    });

    expect(rows.map((row) => row.count)).toEqual([4, 1]);
  });

  it('refuses an inverted range', async () => {
    await expect(
      queries.count({
        name: 'player.heartbeat',
        tenantId: AnalyticsEventSamples.TENANT,
        from: start,
        to: start,
        interval: EventInterval.Day,
        groupBy: null,
      }),
    ).rejects.toMatchObject({ code: AnalyticsErrorCode.InvalidQuery });
  });
});
