import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Expand step of renaming `saga.step_log.operation_id` to `call_id`: adds a nullable `call_id` and lets `operation_id`
 * go null, so a later release can stop writing it. This release writes both columns and reads `operation_id`.
 */
export class AddSagaStepCallId1795000000003 implements MigrationInterface {
  readonly name = 'AddSagaStepCallId1795000000003';

  /**
   * Adds `call_id` and drops the `NOT NULL` of `operation_id`.
   * @param queryRunner Runner of the shard.
   * @returns Nothing.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "saga"."step_log" ADD COLUMN "call_id" character varying(200)',
    );
    await queryRunner.query(
      'ALTER TABLE "saga"."step_log" ALTER COLUMN "operation_id" DROP NOT NULL',
    );
  }

  /**
   * Takes `call_id` away and makes `operation_id` required again.
   * @param queryRunner Runner of the shard.
   * @returns Nothing.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "saga"."step_log" ALTER COLUMN "operation_id" SET NOT NULL',
    );
    await queryRunner.query(
      'ALTER TABLE "saga"."step_log" DROP COLUMN "call_id"',
    );
  }
}
