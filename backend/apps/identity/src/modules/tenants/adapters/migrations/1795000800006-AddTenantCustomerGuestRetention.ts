import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Days each business keeps the email and name of a guest nobody claimed; `NULL` keeps them, as before. */
export class AddTenantCustomerGuestRetention1795000800006 implements MigrationInterface {
  readonly name = 'AddTenantCustomerGuestRetention1795000800006';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenants" ADD "customer_guest_retention_days" integer`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenants" DROP COLUMN "customer_guest_retention_days"`,
    );
  }
}
