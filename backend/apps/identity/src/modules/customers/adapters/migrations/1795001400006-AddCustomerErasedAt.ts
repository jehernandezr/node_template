import { TenantIsolationSql } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * When the email and name of an unclaimed guest were erased by its business's retention, and a maintenance transaction
 * that may reach `customer_accounts` of every tenant of the shard to erase them.
 */
export class AddCustomerErasedAt1795001400006 implements MigrationInterface {
  readonly name = 'AddCustomerErasedAt1795001400006';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" ADD "erased_at" TIMESTAMP WITH TIME ZONE`,
    );
    for (const statement of TenantIsolationSql.allowMaintenance(
      'customer_accounts',
    )) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of TenantIsolationSql.disallowMaintenance(
      'customer_accounts',
    )) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(
      `ALTER TABLE "customer_accounts" DROP COLUMN "erased_at"`,
    );
  }
}
