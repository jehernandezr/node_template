import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Whether the customers of each tenant's business may sign up on their own; closed until the tenant opens it. */
export class AddTenantCustomerSignUp1795000800004 implements MigrationInterface {
  readonly name = 'AddTenantCustomerSignUp1795000800004';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenants" ADD "customer_sign_up" character varying(16) NOT NULL DEFAULT 'closed'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenants" DROP COLUMN "customer_sign_up"`,
    );
  }
}
