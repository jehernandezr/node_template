import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { AthenaEventSql } from '../athena-event-sql.ts';
import { EventInterval } from '../event-interval.enum.ts';
import { AnalyticsErrorCode } from '../errors/analytics-error-code.enum.ts';

describe('AthenaEventSql', () => {
  const start = new FixedClock().now();
  const query = {
    name: 'player.heartbeat',
    tenantId: "o'neil",
    from: start,
    to: new Date(start.getTime() + 2 * DurationMs.Day),
    interval: EventInterval.Day,
    groupBy: 'game',
  };

  it('reads only the days of the range and passes every value as a parameter', () => {
    const statement = AthenaEventSql.count(query, 'events');

    expect(statement.sql).toBe(
      "SELECT date_trunc('day', from_iso8601_timestamp(occurred_at)) AS bucket, element_at(attributes, ?) AS grp, count(*) AS n " +
        'FROM "events" WHERE name = ? AND dt BETWEEN ? AND ? AND tenant_id = ? AND occurred_at >= ? AND occurred_at < ? ' +
        'GROUP BY 1, 2 ORDER BY 1, 2',
    );
    expect(statement.parameters).toEqual([
      "'game'",
      "'player.heartbeat'",
      "'2025-01-01'",
      "'2025-01-02'",
      "'o''neil'",
      `'${start.toISOString()}'`,
      `'${query.to.toISOString()}'`,
    ]);
  });

  it('counts without a group and refuses an unsafe table name', () => {
    expect(
      AthenaEventSql.count({ ...query, groupBy: null }, 'events').sql,
    ).toContain('CAST(NULL AS varchar) AS grp');
    expect(() => AthenaEventSql.count(query, 'events; drop')).toThrow(
      expect.objectContaining({ code: AnalyticsErrorCode.InvalidQuery }),
    );
  });

  it('reads a result row as UTC', () => {
    expect(
      AthenaEventSql.countRow('2025-01-01 00:00:00.000', undefined, '12'),
    ).toEqual({
      bucket: start,
      group: null,
      count: 12,
    });
  });
});
