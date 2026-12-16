import {
  auditTriggerSql,
  dropAuditTriggerSql,
  TenantIsolationSql,
} from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const BASE =
  '"id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "created_by" character varying(64), "updated_by" character varying(64)';

const TABLES = [
  'customer_permissions',
  'customer_rule_sets',
  'customer_groups',
  'customer_group_members',
  'customer_grants',
] as const;

/**
 * The access rules of each business for its customers: the permission catalog, rule sets, groups with their members
 * and the grants to a group or a customer. Audited and isolated by `tenant_id`; members and grants go away with their
 * group, rule set or customer.
 */
export class CreateCustomerAccess1795001400001 implements MigrationInterface {
  readonly name = 'CreateCustomerAccess1795001400001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "customer_permissions" (${BASE}, "key" character varying(64) NOT NULL, "description" character varying(200) NOT NULL, CONSTRAINT "customer_permissions_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "customer_permissions_tenant_key_key" ON "customer_permissions" ("tenant_id", "key")`,
    );
    await queryRunner.query(
      `CREATE TABLE "customer_rule_sets" (${BASE}, "name" character varying(80) NOT NULL, "permissions" jsonb NOT NULL, CONSTRAINT "customer_rule_sets_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "customer_rule_sets_tenant_name_key" ON "customer_rule_sets" ("tenant_id", "name")`,
    );
    await queryRunner.query(
      `CREATE TABLE "customer_groups" (${BASE}, "name" character varying(80) NOT NULL, "every_customer" boolean NOT NULL, CONSTRAINT "customer_groups_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "customer_groups_tenant_name_key" ON "customer_groups" ("tenant_id", "name")`,
    );
    await queryRunner.query(
      `CREATE TABLE "customer_group_members" (${BASE}, "group_id" uuid NOT NULL, "customer_id" uuid NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "customer_group_members_pkey" PRIMARY KEY ("id"), CONSTRAINT "customer_group_members_group_fkey" FOREIGN KEY ("group_id") REFERENCES "customer_groups"("id") ON DELETE CASCADE, CONSTRAINT "customer_group_members_customer_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer_accounts"("id") ON DELETE CASCADE)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "customer_group_members_group_customer_key" ON "customer_group_members" ("group_id", "customer_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "customer_group_members_customer_idx" ON "customer_group_members" ("tenant_id", "customer_id")`,
    );
    await queryRunner.query(
      `CREATE TABLE "customer_grants" (${BASE}, "group_id" uuid, "customer_id" uuid, "rule_set_id" uuid, "permission" character varying(64), "expires_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "customer_grants_pkey" PRIMARY KEY ("id"), CONSTRAINT "customer_grants_group_fkey" FOREIGN KEY ("group_id") REFERENCES "customer_groups"("id") ON DELETE CASCADE, CONSTRAINT "customer_grants_customer_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer_accounts"("id") ON DELETE CASCADE, CONSTRAINT "customer_grants_rule_set_fkey" FOREIGN KEY ("rule_set_id") REFERENCES "customer_rule_sets"("id") ON DELETE CASCADE, CONSTRAINT "customer_grants_subject_check" CHECK (num_nonnulls("group_id", "customer_id") = 1), CONSTRAINT "customer_grants_content_check" CHECK (num_nonnulls("rule_set_id", "permission") = 1))`,
    );
    await queryRunner.query(
      `CREATE INDEX "customer_grants_group_idx" ON "customer_grants" ("tenant_id", "group_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "customer_grants_customer_idx" ON "customer_grants" ("tenant_id", "customer_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "customer_grants_rule_set_idx" ON "customer_grants" ("rule_set_id")`,
    );
    for (const table of TABLES) {
      for (const statement of auditTriggerSql(table)) {
        await queryRunner.query(statement);
      }
      for (const statement of TenantIsolationSql.enable(table)) {
        await queryRunner.query(statement);
      }
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [...TABLES].reverse()) {
      for (const statement of TenantIsolationSql.disable(table)) {
        await queryRunner.query(statement);
      }
      await queryRunner.query(dropAuditTriggerSql(table));
      await queryRunner.query(`DROP TABLE "${table}"`);
    }
  }
}
