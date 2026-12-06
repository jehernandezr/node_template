import { MigrationPhase } from '@platform/persistence';
import type { QueryRunner } from 'typeorm';
import { platformSagaShardMigrations } from '../../platform-saga-shard-entities.ts';
import { ContractSagaStepCallId1795000000005 } from '../1795000000005-contract-saga-step-call-id.migration.ts';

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

describe('ContractSagaStepCallId1795000000005', () => {
  it('ships last with the saga migrations as a contract step', () => {
    expect(platformSagaShardMigrations.at(-1)).toBe(
      ContractSagaStepCallId1795000000005,
    );
    expect(new ContractSagaStepCallId1795000000005().phase).toBe(
      MigrationPhase.Contract,
    );
  });

  it('makes call_id required and drops operation_id, and brings operation_id back on down', async () => {
    const runner = new RecordingRunner();
    const migration = new ContractSagaStepCallId1795000000005();

    await migration.up(runner as unknown as QueryRunner);
    await migration.down(runner as unknown as QueryRunner);

    expect(runner.statements).toEqual([
      'ALTER TABLE "saga"."step_log" ALTER COLUMN "call_id" SET NOT NULL',
      'ALTER TABLE "saga"."step_log" DROP COLUMN "operation_id"',
      'ALTER TABLE "saga"."step_log" ADD COLUMN "operation_id" character varying(200)',
      'UPDATE "saga"."step_log" SET "operation_id" = "call_id"',
      'ALTER TABLE "saga"."step_log" ALTER COLUMN "call_id" DROP NOT NULL',
    ]);
  });
});
