import type { QueryRunner } from 'typeorm';
import { platformSagaShardMigrations } from '../../platform-saga-shard-entities.ts';
import { AddSagaStepCallId1795000000003 } from '../1795000000003-add-saga-step-call-id.migration.ts';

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

describe('AddSagaStepCallId1795000000003', () => {
  it('ships with the saga migrations as an expand step', () => {
    expect(platformSagaShardMigrations).toContain(
      AddSagaStepCallId1795000000003,
    );
    expect('phase' in new AddSagaStepCallId1795000000003()).toBe(false);
  });

  it('adds a nullable call_id and lets operation_id go null, and undoes both on down', async () => {
    const runner = new RecordingRunner();
    const migration = new AddSagaStepCallId1795000000003();

    await migration.up(runner as unknown as QueryRunner);
    await migration.down(runner as unknown as QueryRunner);

    expect(runner.statements).toEqual([
      'ALTER TABLE "saga"."step_log" ADD COLUMN "call_id" character varying(200)',
      'ALTER TABLE "saga"."step_log" ALTER COLUMN "operation_id" DROP NOT NULL',
      'ALTER TABLE "saga"."step_log" ALTER COLUMN "operation_id" SET NOT NULL',
      'ALTER TABLE "saga"."step_log" DROP COLUMN "call_id"',
    ]);
  });
});
