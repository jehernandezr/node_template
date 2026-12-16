import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The catalog index of joined customer logins: one row per joined account, keyed by the customer. */
export class CreateCustomerLogins1795001400002 implements MigrationInterface {
  readonly name = 'CreateCustomerLogins1795001400002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "customer_login_accounts" ("customer_id" uuid NOT NULL, "login_id" uuid NOT NULL, "tenant_id" uuid NOT NULL, "linked_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "customer_login_accounts_pkey" PRIMARY KEY ("customer_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "customer_login_accounts_login_idx" ON "customer_login_accounts" ("login_id")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "customer_login_accounts"`);
  }
}
