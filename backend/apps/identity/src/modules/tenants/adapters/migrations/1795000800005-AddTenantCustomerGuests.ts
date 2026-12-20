import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Whether people may buy from each tenant's business as guests, without an account; closed until the tenant opens it. */
export class AddTenantCustomerGuests1795000800005 implements MigrationInterface {
  readonly name = 'AddTenantCustomerGuests1795000800005';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenants" ADD "customer_guests" character varying(16) NOT NULL DEFAULT 'closed'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenants" DROP COLUMN "customer_guests"`,
    );
  }
}
