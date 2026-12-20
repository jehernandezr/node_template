import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Verified phones of customers, for sign-in by SMS code: a phone is unique within the business among the accounts
 * people registered. The columns start empty, so the unique index cannot meet a duplicate.
 */
export class AddCustomerPhones1795001400004 implements MigrationInterface {
  readonly name = 'AddCustomerPhones1795001400004';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" ADD "phone" character varying(16)`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" ADD "phone_verified_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "customer_accounts_tenant_registered_phone_key" ON "customer_accounts" ("tenant_id", "phone") WHERE "phone" IS NOT NULL AND "status" IN ('pending_verification', 'active')`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "customer_accounts_tenant_registered_phone_key"`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" DROP COLUMN "phone_verified_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" DROP COLUMN "phone"`,
    );
  }
}
