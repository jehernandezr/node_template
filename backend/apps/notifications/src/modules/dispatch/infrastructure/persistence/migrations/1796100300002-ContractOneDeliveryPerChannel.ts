import { MigrationPhase } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * One delivery per notification and channel in the schema. It deletes the later duplicates of a pair, keeping the
 * row with the smallest id, drops an invalid index a failed concurrent build may have left, then builds the unique index
 * without locking writes, which needs a migration outside a transaction. It is a contract step: every release that runs with it derives the delivery id from the pair.
 */
export class ContractOneDeliveryPerChannel1796100300002 implements MigrationInterface {
  readonly name = 'ContractOneDeliveryPerChannel1796100300002';
  readonly phase = MigrationPhase.Contract;
  readonly transaction = false;

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "notification_deliveries" "d" USING "notification_deliveries" "k" WHERE "d"."notification_id" = "k"."notification_id" AND "d"."channel" = "k"."channel" AND "d"."id" > "k"."id"`,
    );
    await queryRunner.query(
      `DROP INDEX CONCURRENTLY IF EXISTS "notification_deliveries_notification_channel_key"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX CONCURRENTLY "notification_deliveries_notification_channel_key" ON "notification_deliveries" ("notification_id", "channel")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX CONCURRENTLY IF EXISTS "notification_deliveries_notification_channel_key"`,
    );
  }
}
