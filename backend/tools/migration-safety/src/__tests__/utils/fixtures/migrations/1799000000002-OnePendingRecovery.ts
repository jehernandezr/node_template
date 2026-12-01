import type { MigrationInterface, QueryRunner } from 'typeorm';

export class OnePendingRecovery1799000000002 implements MigrationInterface {
  readonly name = 'OnePendingRecovery1799000000002';

  async up(queryRunner: QueryRunner): Promise<void> {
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
