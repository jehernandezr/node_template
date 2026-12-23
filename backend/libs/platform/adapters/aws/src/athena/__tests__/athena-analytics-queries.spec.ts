import type { StartQueryExecutionCommand } from '@aws-sdk/client-athena';
import { AnalyticsErrorCode, EventInterval } from '@platform/analytics';
import { FixedClock } from '@platform/kernel/test-utils';
import { FakeAthenaClient } from '../../__tests__/utils/index.ts';
import { AthenaAnalyticsQueries } from '../athena-analytics-queries.ts';

describe('AthenaAnalyticsQueries', () => {
  const start = new FixedClock().now();
  const query = {
    name: 'player.heartbeat',
    tenantId: 'tenant-a',
    from: start,
    to: new Date(start.getTime() + 1),
    interval: EventInterval.Hour,
    groupBy: 'game',
  };
  const table = {
    database: 'analytics',
    table: 'events',
    workGroup: 'events',
    pollMs: 1,
    timeoutMs: 1000,
  };

  it('runs the query with parameters, waits for it and reads every page after the header', async () => {
    const athena = new FakeAthenaClient(['QUEUED', 'RUNNING', 'SUCCEEDED']);
    const queries = new AthenaAnalyticsQueries(athena, table);

    const rows = await queries.count(query);

    expect(rows).toEqual([
      { bucket: start, group: 'chess', count: 3 },
      { bucket: start, group: 'chess', count: 4 },
    ]);
    const started = athena.sent[0] as StartQueryExecutionCommand;
    expect(started.input).toMatchObject({
      WorkGroup: 'events',
      QueryExecutionContext: { Database: 'analytics' },
      ExecutionParameters: expect.arrayContaining(["'tenant-a'"]),
    });
  });

  it('reports a failed query and a query past its time as QUERY_FAILED', async () => {
    const failed = new AthenaAnalyticsQueries(
      new FakeAthenaClient(['FAILED']),
      table,
    );
    const late = new AthenaAnalyticsQueries(new FakeAthenaClient(['RUNNING']), {
      ...table,
      pollMs: 5,
      timeoutMs: 20,
    });

    await expect(failed.count(query)).rejects.toMatchObject({
      code: AnalyticsErrorCode.QueryFailed,
    });
    await expect(late.count(query)).rejects.toMatchObject({
      code: AnalyticsErrorCode.QueryFailed,
      retryable: true,
    });
  });
});
