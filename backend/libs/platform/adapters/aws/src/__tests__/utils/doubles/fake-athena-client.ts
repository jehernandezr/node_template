import {
  AthenaClient,
  GetQueryExecutionCommand,
  GetQueryResultsCommand,
  StartQueryExecutionCommand,
} from '@aws-sdk/client-athena';
import type { SdkCommand } from './sdk-responder-table.ts';

/**
 * Fake `AthenaClient` for one query: it starts `execution-1`, reports the given states in turn (the last repeats) and
 * returns a header and one row per count, one row per page, with the bucket of midnight 2025-01-01 and group `chess`.
 */
export class FakeAthenaClient extends AthenaClient {
  readonly sent: SdkCommand[] = [];

  /**
   * @param states States `GetQueryExecution` reports, in order.
   * @param counts Count of each result row.
   */
  constructor(
    private readonly states: string[],
    private readonly counts: readonly string[] = ['3', '4'],
  ) {
    super({
      region: 'us-east-1',
      credentials: { accessKeyId: 'AKIDFAKE', secretAccessKey: 'fake-secret' },
    });
  }

  override send = (async (command: SdkCommand) => {
    this.sent.push(command);
    if (command instanceof StartQueryExecutionCommand) {
      return { QueryExecutionId: 'execution-1' };
    }
    if (command instanceof GetQueryExecutionCommand) {
      const state =
        this.states.length > 1 ? this.states.shift() : this.states[0];
      return {
        QueryExecution: {
          Status: { State: state, StateChangeReason: 'syntax error' },
        },
      };
    }
    if (command instanceof GetQueryResultsCommand) {
      const page = Number(command.input.NextToken ?? '0');
      const row = {
        Data: [
          { VarCharValue: '2025-01-01 00:00:00.000' },
          { VarCharValue: 'chess' },
          { VarCharValue: this.counts[page] },
        ],
      };
      const header = {
        Data: [
          { VarCharValue: 'bucket' },
          { VarCharValue: 'grp' },
          { VarCharValue: 'n' },
        ],
      };
      return {
        ResultSet: { Rows: page === 0 ? [header, row] : [row] },
        NextToken: page + 1 < this.counts.length ? String(page + 1) : undefined,
      };
    }
    return {};
  }) as AthenaClient['send'];
}
