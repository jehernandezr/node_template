import {
  auditTriggerSql,
  dropAuditTriggerSql,
  TenantIsolationSql,
} from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const BASE =
  '"id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "created_by" character varying(64), "updated_by" character varying(64)';

/** `files` with its audit, RLS per tenant and the maintenance policy for purges. */
export class CreateFiles1797000100000 implements MigrationInterface {
  readonly name = 'CreateFiles1797000100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "files" (${BASE}, "file_name" character varying(255) NOT NULL, "content_type" character varying(255) NOT NULL, "size" bigint NOT NULL, "status" character varying(16) NOT NULL, "created_by_home_tenant_id" uuid NOT NULL, "ready_at" TIMESTAMP WITH TIME ZONE, "sha256" character varying(44), "multipart_upload_id" character varying(1024), "rejection" character varying(16), "delete_after" TIMESTAMP WITH TIME ZONE, "locked_until" TIMESTAMP WITH TIME ZONE, CONSTRAINT "files_pkey" PRIMARY KEY ("id"), CONSTRAINT "files_status_check" CHECK ("status" IN ('pending_upload', 'scanning', 'ready', 'rejected')), CONSTRAINT "files_rejection_check" CHECK ("rejection" IN ('mismatch', 'malware')), CONSTRAINT "files_size_check" CHECK ("size" > 0))`,
    );
    await queryRunner.query(
      `CREATE INDEX "files_delete_after_idx" ON "files" ("delete_after")`,
    );
    for (const statement of [
      ...auditTriggerSql('files'),
      ...TenantIsolationSql.enable('files'),
      ...TenantIsolationSql.allowMaintenance('files'),
    ]) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of [
      ...TenantIsolationSql.disallowMaintenance('files'),
      ...TenantIsolationSql.disable('files'),
    ]) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(dropAuditTriggerSql('files'));
    await queryRunner.query(`DROP TABLE "files"`);
  }
}
