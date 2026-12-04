import { MigrationPhase } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * One pending MFA recovery per user in the schema. It expires every pending recovery of a user but the newest, then
 * adds the partial unique index. It is a contract step: every release that runs with it starts a recovery under the
 * per-user lock and expires the previous one first.
 */
export class ContractOnePendingRecovery1795000500001 implements MigrationInterface {
  readonly name = 'ContractOnePendingRecovery1795000500001';
  readonly phase = MigrationPhase.Contract;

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
      `DROP INDEX IF EXISTS "mfa_recoveries_one_pending_key"`,
    );
  }
}
