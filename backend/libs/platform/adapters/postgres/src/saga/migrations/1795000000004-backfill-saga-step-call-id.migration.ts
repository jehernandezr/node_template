import { SessionSetting } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migrate step of renaming `saga.step_log.operation_id` to `call_id`: copies `operation_id` into the `call_id` of the
 * rows that lack it, in batches that each commit on their own. The log has forced row security, so the copy runs in a
 * maintenance session. This release reads `call_id` and still writes both columns.
 */
export class BackfillSagaStepCallId1795000000004 implements MigrationInterface {
  readonly name = 'BackfillSagaStepCallId1795000000004';
  readonly transaction = false;

  /** Rows copied per batch. */
  static readonly BATCH = 5000;

  private static readonly COPY_BATCH = `WITH "batch" AS (
  SELECT "saga_id", "step_index", "direction" FROM "saga"."step_log"
  WHERE "call_id" IS NULL AND "operation_id" IS NOT NULL
  ORDER BY "saga_id", "step_index", "direction"
  LIMIT ${BackfillSagaStepCallId1795000000004.BATCH} FOR UPDATE SKIP LOCKED)
UPDATE "saga"."step_log" "s" SET "call_id" = "s"."operation_id" FROM "batch" "b"
WHERE "s"."saga_id" = "b"."saga_id" AND "s"."step_index" = "b"."step_index" AND "s"."direction" = "b"."direction"`;

  /**
   * Copies `operation_id` into `call_id` batch by batch until a batch copies nothing.
   * @param queryRunner Runner of the shard, outside a transaction.
   * @returns Nothing.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `SELECT set_config('${SessionSetting.Maintenance}', 'on', false)`,
    );
    try {
      let copied: number;
      do {
        const result: [unknown, number] = await queryRunner.query(
          BackfillSagaStepCallId1795000000004.COPY_BATCH,
        );
        copied = result[1];
      } while (copied > 0);
    } finally {
      await queryRunner.query(
        `SELECT set_config('${SessionSetting.Maintenance}', '', false)`,
      );
    }
  }

  /**
   * Nothing to undo: `operation_id` is still intact.
   * @returns Nothing.
   */
  async down(): Promise<void> {
    return Promise.resolve();
  }
}
