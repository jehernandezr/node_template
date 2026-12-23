import { TenantIsolationSql } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const BASE =
  '"id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "created_by" character varying(64), "updated_by" character varying(64)';

/**
 * The units taken through `@platform/holds` in a service's shards, unique per tenant, resource and unit, with RLS per
 * tenant. A service that holds units adds it to its shard migrations.
 */
export class CreateUnitClaims1794800001401 implements MigrationInterface {
  readonly name = 'CreateUnitClaims1794800001401';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "unit_claims" (${BASE}, "resource" character varying(200) NOT NULL, "unit" character varying(100) NOT NULL, "owner_ref" character varying(200) NOT NULL, CONSTRAINT "unit_claims_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "unit_claims_tenant_resource_unit_key" ON "unit_claims" ("tenant_id", "resource", "unit")`,
    );
    for (const statement of TenantIsolationSql.enable('unit_claims')) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of TenantIsolationSql.disable('unit_claims')) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(`DROP TABLE "unit_claims"`);
  }
}
