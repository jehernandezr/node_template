import { TenantIsolationSql } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const COLUMNS =
  '"user_id" uuid NOT NULL, "agreement_id" uuid NOT NULL, "version_id" uuid NOT NULL, "version" integer NOT NULL, "sha256" character varying(44) NOT NULL, "method" character varying(32) NOT NULL, "accepted_at" TIMESTAMP WITH TIME ZONE NOT NULL, "revoked_at" TIMESTAMP WITH TIME ZONE, "ip" character varying(45) NOT NULL, "user_agent" character varying(512) NOT NULL, "device_id" character varying(128), "trace_id" character varying(64), "signature" character varying(256), "evidence_file_id" uuid';

/**
 * `user_acceptances`, in the shard of each person and keyed by their home tenant, and `tenant_acceptances`, isolated per tenant. `acceptance_codes` keeps the hash of each emailed code beside the person's acceptances. Acceptance rows are evidence:
 * a withdrawal sets `revoked_at`, the stored evidence PDF sets `evidence_file_id`, and nothing is deleted.
 */
export class CreateAcceptances1797000100001 implements MigrationInterface {
  readonly name = 'CreateAcceptances1797000100001';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table, tenant] of [
      ['user_acceptances', 'home_tenant_id'],
      ['tenant_acceptances', 'tenant_id'],
    ]) {
      await queryRunner.query(
        `CREATE TABLE "${table}" ("id" uuid NOT NULL, "${tenant}" uuid NOT NULL, ${COLUMNS}, CONSTRAINT "${table}_pkey" PRIMARY KEY ("id"))`,
      );
    }
    await queryRunner.query(
      `CREATE INDEX "user_acceptances_user_idx" ON "user_acceptances" ("user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "tenant_acceptances_tenant_idx" ON "tenant_acceptances" ("tenant_id")`,
    );
    await queryRunner.query(
      `CREATE TABLE "acceptance_codes" ("id" uuid NOT NULL, "home_tenant_id" uuid NOT NULL, "user_id" uuid NOT NULL, "version_id" uuid NOT NULL, "code_hash" character(64) NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "attempts" integer NOT NULL, "used_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "acceptance_codes_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "acceptance_codes_user_idx" ON "acceptance_codes" ("user_id")`,
    );
    for (const statement of [
      ...TenantIsolationSql.enable('tenant_acceptances'),
      ...TenantIsolationSql.allowMaintenance('tenant_acceptances'),
    ]) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of [
      ...TenantIsolationSql.disallowMaintenance('tenant_acceptances'),
      ...TenantIsolationSql.disable('tenant_acceptances'),
    ]) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(`DROP TABLE "acceptance_codes"`);
    await queryRunner.query(`DROP TABLE "tenant_acceptances"`);
    await queryRunner.query(`DROP TABLE "user_acceptances"`);
  }
}
