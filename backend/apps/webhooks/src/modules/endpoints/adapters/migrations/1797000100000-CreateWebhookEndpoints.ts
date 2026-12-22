import { TenantIsolationSql } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/** `webhook_endpoints`, isolated per tenant, with its signing secrets sealed. */
export class CreateWebhookEndpoints1797000100000 implements MigrationInterface {
  readonly name = 'CreateWebhookEndpoints1797000100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "webhook_endpoints" ("id" uuid NOT NULL, "tenant_id" uuid NOT NULL, "url" character varying(2048) NOT NULL, "event_types" text array NOT NULL, "description" character varying(256), "status" character varying(16) NOT NULL, "secret_sealed" character varying(256) NOT NULL, "previous_secret_sealed" character varying(256), "previous_secret_until" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "secret_rotated_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "webhook_endpoints_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "webhook_endpoints_tenant_idx" ON "webhook_endpoints" ("tenant_id")`,
    );
    for (const statement of [
      ...TenantIsolationSql.enable('webhook_endpoints'),
      ...TenantIsolationSql.allowMaintenance('webhook_endpoints'),
    ]) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of [
      ...TenantIsolationSql.disallowMaintenance('webhook_endpoints'),
      ...TenantIsolationSql.disable('webhook_endpoints'),
    ]) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(`DROP TABLE "webhook_endpoints"`);
  }
}
