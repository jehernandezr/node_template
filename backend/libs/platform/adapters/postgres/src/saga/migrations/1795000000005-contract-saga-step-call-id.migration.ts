import { MigrationPhase } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Contract step of renaming `saga.step_log.operation_id` to `call_id`: drops `operation_id`, which no release has
 * written since the previous deploy, and makes `call_id` required. Every row has it after the backfill step.
 */
export class ContractSagaStepCallId1795000000005 implements MigrationInterface {
  readonly name = 'ContractSagaStepCallId1795000000005';
  readonly phase = MigrationPhase.Contract;

  /**
   * Makes `call_id` required and drops `operation_id`.
   * @param queryRunner Runner of the shard.
   * @returns Nothing.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "saga"."step_log" ALTER COLUMN "call_id" SET NOT NULL',
    );
    await queryRunner.query(
      'ALTER TABLE "saga"."step_log" DROP COLUMN "operation_id"',
    );
  }

  /**
   * Brings `operation_id` back as a nullable copy of `call_id` and lets `call_id` go null again.
   * @param queryRunner Runner of the shard.
   * @returns Nothing.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "saga"."step_log" ADD COLUMN "operation_id" character varying(200)',
    );
    await queryRunner.query(
      'UPDATE "saga"."step_log" SET "operation_id" = "call_id"',
    );
    await queryRunner.query(
      'ALTER TABLE "saga"."step_log" ALTER COLUMN "call_id" DROP NOT NULL',
    );
  }
}
