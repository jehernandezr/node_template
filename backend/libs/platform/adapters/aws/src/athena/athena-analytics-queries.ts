import {
  GetQueryExecutionCommand,
  GetQueryResultsCommand,
  QueryExecutionState,
  StartQueryExecutionCommand,
  type AthenaClient,
} from '@aws-sdk/client-athena';
import {
  AnalyticsError,
  AnalyticsQueries,
  AthenaEventSql,
  type EventCount,
  type EventCountQuery,
} from '@platform/analytics';
import { AbortableWait } from '@platform/resilience';

/** Where the event table lives and how long a query may take. */
export interface AthenaEventTable {
  readonly database: string;
  readonly table: string;
  readonly workGroup: string;
  readonly pollMs: number;
  readonly timeoutMs: number;
}

/**
 * `AnalyticsQueries` on Athena over the event table of the `event-analytics` Terraform module. It starts the query
 * with its values as execution parameters, polls until it ends and reads every page of the result; a failed,
 * cancelled or late query is `QUERY_FAILED`.
 */
export class AthenaAnalyticsQueries extends AnalyticsQueries {
  /**
   * @param client Athena client.
   * @param events Database, table, workgroup and timing.
   */
  constructor(
    private readonly client: AthenaClient,
    private readonly events: AthenaEventTable,
  ) {
    super();
  }

  override async count(query: EventCountQuery): Promise<readonly EventCount[]> {
    const statement = AthenaEventSql.count(query, this.events.table);
    const signal = AbortSignal.timeout(this.events.timeoutMs);
    try {
      const started = await this.client.send(
        new StartQueryExecutionCommand({
          QueryString: statement.sql,
          ExecutionParameters: [...statement.parameters],
          WorkGroup: this.events.workGroup,
          QueryExecutionContext: { Database: this.events.database },
        }),
      );
      const executionId = started.QueryExecutionId;
      if (executionId === undefined) {
        throw AnalyticsError.queryFailed('Athena returned no execution id');
      }
      await this.waitFor(executionId, signal);
      return await this.rowsOf(executionId);
    } catch (error) {
      if (error instanceof AnalyticsError) {
        throw error;
      }
      throw AnalyticsError.queryFailed((error as Error).name);
    }
  }

  private async waitFor(
    executionId: string,
    signal: AbortSignal,
  ): Promise<void> {
    for (;;) {
      const execution = await this.client.send(
        new GetQueryExecutionCommand({ QueryExecutionId: executionId }),
      );
      const status = execution.QueryExecution?.Status;
      if (status?.State === QueryExecutionState.SUCCEEDED) {
        return;
      }
      if (
        status?.State === QueryExecutionState.FAILED ||
        status?.State === QueryExecutionState.CANCELLED
      ) {
        throw AnalyticsError.queryFailed(
          status.StateChangeReason ?? status.State,
        );
      }
      await AbortableWait.sleep(this.events.pollMs, signal);
    }
  }

  private async rowsOf(executionId: string): Promise<EventCount[]> {
    const rows: EventCount[] = [];
    let nextToken: string | undefined;
    let header = true;
    do {
      const page = await this.client.send(
        new GetQueryResultsCommand({
          QueryExecutionId: executionId,
          NextToken: nextToken,
        }),
      );
      for (const row of page.ResultSet?.Rows ?? []) {
        if (header) {
          header = false;
          continue;
        }
        const [bucket, group, count] = (row.Data ?? []).map(
          (cell) => cell.VarCharValue,
        );
        rows.push(AthenaEventSql.countRow(bucket ?? '', group, count ?? '0'));
      }
      nextToken = page.NextToken;
    } while (nextToken !== undefined);
    return rows;
  }
}
