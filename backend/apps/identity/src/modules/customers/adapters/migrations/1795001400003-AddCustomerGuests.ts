import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Guests in `customer_accounts`: rows without a password that may share an email, so the email stays unique only
 * among the accounts people registered, and a claimed guest records the account that took it.
 */
export class AddCustomerGuests1795001400003 implements MigrationInterface {
  readonly name = 'AddCustomerGuests1795001400003';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" ALTER COLUMN "password_hash" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" ADD "claimed_by" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" ADD "claimed_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "customer_accounts_tenant_registered_email_key" ON "customer_accounts" ("tenant_id", "email") WHERE "status" IN ('pending_verification', 'active')`,
    );
    await queryRunner.query(`DROP INDEX "customer_accounts_tenant_email_key"`);
    await queryRunner.query(
      `CREATE INDEX "customer_accounts_tenant_guest_email_idx" ON "customer_accounts" ("tenant_id", "email") WHERE "status" = 'guest'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "customer_accounts" WHERE "status" IN ('guest', 'claimed')`,
    );
    await queryRunner.query(
      `DROP INDEX "customer_accounts_tenant_guest_email_idx"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "customer_accounts_tenant_email_key" ON "customer_accounts" ("tenant_id", "email")`,
    );
    await queryRunner.query(
      `DROP INDEX "customer_accounts_tenant_registered_email_key"`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" DROP COLUMN "claimed_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" DROP COLUMN "claimed_by"`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" ALTER COLUMN "password_hash" SET NOT NULL`,
    );
  }
}
