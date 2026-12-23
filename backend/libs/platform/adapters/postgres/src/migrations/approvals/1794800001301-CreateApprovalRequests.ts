import { TenantIsolationSql } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const BASE =
  '"id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "created_by" character varying(64), "updated_by" character varying(64)';

/**
 * The maker-checker requests of `@platform/approvals` in a service's shards, with RLS per tenant. A service that asks
 * for approvals adds it to its shard migrations.
 */
export class CreateApprovalRequests1794800001301 implements MigrationInterface {
  readonly name = 'CreateApprovalRequests1794800001301';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "approval_requests" (${BASE}, "action" character varying(100) NOT NULL, "subject" character varying(200) NOT NULL, "amount_minor" bigint, "payload" jsonb NOT NULL, "maker_id" character varying(64) NOT NULL, "required_approvals" integer NOT NULL, "permission" character varying(100) NOT NULL, "approvals" jsonb NOT NULL, "status" character varying(10) NOT NULL, "reason" character varying(500), "requested_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "decided_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "approval_requests_pkey" PRIMARY KEY ("id"), CONSTRAINT "approval_requests_status_check" CHECK ("status" IN ('pending', 'approved', 'rejected', 'cancelled', 'expired', 'executed')), CONSTRAINT "approval_requests_required_check" CHECK ("required_approvals" >= 0))`,
    );
    await queryRunner.query(
      `CREATE INDEX "approval_requests_tenant_pending_expiry_idx" ON "approval_requests" ("tenant_id", "expires_at") WHERE "status" = 'pending'`,
    );
    for (const statement of TenantIsolationSql.enable('approval_requests')) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of TenantIsolationSql.disable('approval_requests')) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(`DROP TABLE "approval_requests"`);
  }
}
