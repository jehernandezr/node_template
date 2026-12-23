import { TenantIsolationSql } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const BASE =
  '"id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "created_by" character varying(64), "updated_by" character varying(64)';

/**
 * The model calls of `@platform/ai` in a service's shards, with RLS per tenant and the maintenance policy that lets the
 * retention and the erasure of a user delete across tenants.
 */
export class CreateAiInteractions1794800001601 implements MigrationInterface {
  readonly name = 'CreateAiInteractions1794800001601';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "ai_interactions" (${BASE}, "user_id" character varying(64), "purpose" character varying(120) NOT NULL, "model" character varying(100) NOT NULL, "input" text NOT NULL, "output" text NOT NULL, "tool_calls" text array NOT NULL, "stop_reason" character varying(20) NOT NULL, "input_tokens" integer NOT NULL, "output_tokens" integer NOT NULL, "cache_read_tokens" integer NOT NULL, "cache_write_tokens" integer NOT NULL, CONSTRAINT "ai_interactions_pkey" PRIMARY KEY ("id"), CONSTRAINT "ai_interactions_tokens_check" CHECK ("input_tokens" >= 0 AND "output_tokens" >= 0 AND "cache_read_tokens" >= 0 AND "cache_write_tokens" >= 0))`,
    );
    await queryRunner.query(
      `CREATE INDEX "ai_interactions_tenant_created_idx" ON "ai_interactions" ("tenant_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "ai_interactions_user_idx" ON "ai_interactions" ("user_id")`,
    );
    for (const statement of [
      ...TenantIsolationSql.enable('ai_interactions'),
      ...TenantIsolationSql.allowMaintenance('ai_interactions'),
    ]) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of [
      ...TenantIsolationSql.disallowMaintenance('ai_interactions'),
      ...TenantIsolationSql.disable('ai_interactions'),
    ]) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(`DROP TABLE "ai_interactions"`);
  }
}
