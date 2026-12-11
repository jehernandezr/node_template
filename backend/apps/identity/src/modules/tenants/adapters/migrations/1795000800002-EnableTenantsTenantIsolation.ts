import { TenantIsolationSql } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * RLS by `tenant_id` on the module's tenant tables, and the maintenance policy that lets the backoffice list the
 * tenants of every shard.
 */
export class EnableTenantsTenantIsolation1795000800002 implements MigrationInterface {
  readonly name = 'EnableTenantsTenantIsolation1795000800002';

  private static readonly TABLES = ['tenants'];

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of EnableTenantsTenantIsolation1795000800002.TABLES) {
      for (const statement of [
        ...TenantIsolationSql.enable(table),
        ...TenantIsolationSql.allowMaintenance(table),
      ]) {
        await queryRunner.query(statement);
      }
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of EnableTenantsTenantIsolation1795000800002.TABLES) {
      for (const statement of [
        ...TenantIsolationSql.disallowMaintenance(table),
        ...TenantIsolationSql.disable(table),
      ]) {
        await queryRunner.query(statement);
      }
    }
  }
}
