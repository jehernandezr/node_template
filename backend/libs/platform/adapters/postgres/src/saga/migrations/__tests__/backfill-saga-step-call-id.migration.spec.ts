import { SessionSetting } from '@platform/persistence';
import type { QueryRunner } from 'typeorm';
import { platformSagaShardMigrations } from '../../platform-saga-shard-entities.js';
import { BackfillSagaStepCallId1795000000004 } from '../1795000000004-backfill-saga-step-call-id.migration.js';

/** Records each statement and answers the batch updates with the given row counts, in order. */
class BatchRunner {
  readonly statements: string[] = [];

  constructor(private readonly counts: number[]) {}

  /**
   * Records one statement.
   * @param sql The statement.
   * @returns The `[rows, count]` pair of an update, or nothing for any other statement.
   */
  query(sql: string): Promise<[unknown, number] | undefined> {
    this.statements.push(sql);
    return Promise.resolve(
      sql.startsWith('WITH') ? [[], this.counts.shift() ?? 0] : undefined,
    );
  }
}

describe('BackfillSagaStepCallId1795000000004', () => {
  it('ships with the saga migrations after the expand step, outside a transaction', () => {
    expect(platformSagaShardMigrations.at(-1)).toBe(
      BackfillSagaStepCallId1795000000004,
    );
    expect(new BackfillSagaStepCallId1795000000004().transaction).toBe(false);
  });

  it('copies batch by batch until one copies nothing, inside a maintenance session it always closes', async () => {
    const runner = new BatchRunner([
      BackfillSagaStepCallId1795000000004.BATCH,
      12,
      0,
    ]);

    await new BackfillSagaStepCallId1795000000004().up(
      runner as unknown as QueryRunner,
    );

    expect(runner.statements).toHaveLength(5);
    expect(runner.statements[0]).toContain(
      `set_config('${SessionSetting.Maintenance}', 'on', false)`,
    );
    expect(
      runner.statements.slice(1, 4).every((sql) => sql.startsWith('WITH')),
    ).toBe(true);
    expect(runner.statements[4]).toContain(
      `set_config('${SessionSetting.Maintenance}', '', false)`,
    );
  });
});
