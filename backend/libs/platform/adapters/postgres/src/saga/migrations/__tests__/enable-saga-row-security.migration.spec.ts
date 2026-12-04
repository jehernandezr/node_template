import { MigrationPhase } from '@platform/persistence';
import type { QueryRunner } from 'typeorm';
import { platformSagaShardMigrations } from '../../platform-saga-shard-entities.js';
import { EnableSagaRowSecurity1795000000002 } from '../1795000000002-enable-saga-row-security.migration.js';

/** Records the statements a migration sends. */
class RecordingRunner {
  readonly statements: string[] = [];

  /**
   * Records one statement.
   * @param sql The statement.
   * @returns Nothing.
   */
  query(sql: string): Promise<void> {
    this.statements.push(sql);
    return Promise.resolve();
  }
}

describe('EnableSagaRowSecurity1795000000002', () => {
  it('ships with the saga migrations as a contract step', () => {
    expect(platformSagaShardMigrations).toContain(
      EnableSagaRowSecurity1795000000002,
    );
    expect(new EnableSagaRowSecurity1795000000002().phase).toBe(
      MigrationPhase.Contract,
    );
  });

  it('forces row security with a policy on both saga tables and takes every policy away on down', async () => {
    const runner = new RecordingRunner();
    const migration = new EnableSagaRowSecurity1795000000002();

    await migration.up(runner as unknown as QueryRunner);
    const up = [...runner.statements];
    await migration.down(runner as unknown as QueryRunner);
    const down = runner.statements.slice(up.length);

    for (const table of ['"saga"."instances"', '"saga"."step_log"']) {
      expect(up).toContain(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
      expect(down).toContain(`ALTER TABLE ${table} DISABLE ROW LEVEL SECURITY`);
    }
    const created = up.flatMap(
      (statement) => /^CREATE POLICY ("\w+")/.exec(statement)?.[1] ?? [],
    );
    expect(created).toHaveLength(3);
    for (const policy of created) {
      expect(down.some((statement) => statement.includes(policy))).toBe(true);
    }
  });
});
