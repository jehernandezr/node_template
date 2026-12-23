import { TenantIsolationSql } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const BASE =
  '"id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "created_by" character varying(64), "updated_by" character varying(64)';

/**
 * The places of `@platform/places` in a service's shards, with RLS per tenant and a GiST index on the location for
 * "near me". It needs the `cube` and `earthdistance` extensions, which the database provisioning creates.
 */
export class CreatePlaces1794800001501 implements MigrationInterface {
  readonly name = 'CreatePlaces1794800001501';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "places" (${BASE}, "kind" character varying(10) NOT NULL, "parent_id" uuid, "name" character varying(200) NOT NULL, "country_code" character(2) NOT NULL, "time_zone" character varying(64) NOT NULL, "latitude" double precision, "longitude" double precision, CONSTRAINT "places_pkey" PRIMARY KEY ("id"), CONSTRAINT "places_kind_check" CHECK ("kind" IN ('country', 'region', 'city', 'venue')), CONSTRAINT "places_location_check" CHECK (("latitude" IS NULL) = ("longitude" IS NULL)))`,
    );
    await queryRunner.query(
      `CREATE INDEX "places_tenant_parent_name_idx" ON "places" ("tenant_id", "parent_id", "name")`,
    );
    await queryRunner.query(
      `CREATE INDEX "places_location_idx" ON "places" USING gist (ll_to_earth("latitude", "longitude")) WHERE "latitude" IS NOT NULL`,
    );
    for (const statement of TenantIsolationSql.enable('places')) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of TenantIsolationSql.disable('places')) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(`DROP TABLE "places"`);
  }
}
