import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A user has at most one pending recovery: a second start answers with the first one and sends no email. The
 * older pending recoveries of a user who has several expire first, so the unique index can be built.
 */
export class OnePendingMfaRecovery1795000500001 implements MigrationInterface {
  readonly name = 'OnePendingMfaRecovery1795000500001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "mfa_recoveries" SET "status" = 'expired', "version" = "version" + 1, "updated_at" = now() WHERE "status" = 'pending' AND "id" NOT IN (SELECT DISTINCT ON ("user_id") "id" FROM "mfa_recoveries" WHERE "status" = 'pending' ORDER BY "user_id", "requested_at" DESC, "id" DESC)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "mfa_recoveries_one_pending_key" ON "mfa_recoveries" ("user_id") WHERE "status" = 'pending'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."mfa_recoveries_one_pending_key"`,
    );
  }
}
