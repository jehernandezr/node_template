import { TenantIsolationSql } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * `webhook_deliveries`, isolated per tenant, with one row per message and endpoint, and `failing_since` on the
 * endpoints. The partial index serves the job that sends the due deliveries.
 */
export class CreateWebhookDeliveries1797000100001 implements MigrationInterface {
  readonly name = 'CreateWebhookDeliveries1797000100001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "webhook_endpoints" ADD "failing_since" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `CREATE TABLE "webhook_deliveries" ("id" uuid NOT NULL, "tenant_id" uuid NOT NULL, "endpoint_id" uuid NOT NULL, "message_id" character varying(128) NOT NULL, "event_type" character varying(64) NOT NULL, "body" text NOT NULL, "status" character varying(16) NOT NULL, "attempts" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "next_attempt_at" TIMESTAMP WITH TIME ZONE, "last_attempt_at" TIMESTAMP WITH TIME ZONE, "last_response_status" integer, "last_error" character varying(256), CONSTRAINT "webhook_deliveries_pkey" PRIMARY KEY ("id"), CONSTRAINT "webhook_deliveries_message_key" UNIQUE ("endpoint_id", "message_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "webhook_deliveries_endpoint_idx" ON "webhook_deliveries" ("tenant_id", "endpoint_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "webhook_deliveries_due_idx" ON "webhook_deliveries" ("next_attempt_at") WHERE "status" = 'pending'`,
    );
    for (const statement of [
      ...TenantIsolationSql.enable('webhook_deliveries'),
      ...TenantIsolationSql.allowMaintenance('webhook_deliveries'),
    ]) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of [
      ...TenantIsolationSql.disallowMaintenance('webhook_deliveries'),
      ...TenantIsolationSql.disable('webhook_deliveries'),
    ]) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(`DROP TABLE "webhook_deliveries"`);
    await queryRunner.query(
      `ALTER TABLE "webhook_endpoints" DROP COLUMN "failing_since"`,
    );
  }
}
