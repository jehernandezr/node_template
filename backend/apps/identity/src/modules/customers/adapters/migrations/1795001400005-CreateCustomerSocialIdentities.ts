import {
  auditTriggerSql,
  dropAuditTriggerSql,
  TenantIsolationSql,
} from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The provider accounts (Google, Apple) that sign in to customer accounts: one per provider and customer, and a
 * provider account in one customer account of the business at most. Audited and isolated by `tenant_id`; the rows go
 * away with their account.
 */
export class CreateCustomerSocialIdentities1795001400005 implements MigrationInterface {
  readonly name = 'CreateCustomerSocialIdentities1795001400005';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "customer_social_identities" ("id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "created_by" character varying(64), "updated_by" character varying(64), "customer_id" uuid NOT NULL, "provider" character varying(16) NOT NULL, "subject" character varying(255) NOT NULL, "email" character varying(254), CONSTRAINT "customer_social_identities_pkey" PRIMARY KEY ("id"), CONSTRAINT "customer_social_identities_customer_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer_accounts"("id") ON DELETE CASCADE)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "customer_social_identities_tenant_subject_key" ON "customer_social_identities" ("tenant_id", "provider", "subject")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "customer_social_identities_tenant_customer_key" ON "customer_social_identities" ("tenant_id", "customer_id", "provider")`,
    );
    for (const statement of auditTriggerSql('customer_social_identities')) {
      await queryRunner.query(statement);
    }
    for (const statement of TenantIsolationSql.enable(
      'customer_social_identities',
    )) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of TenantIsolationSql.disable(
      'customer_social_identities',
    )) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(dropAuditTriggerSql('customer_social_identities'));
    await queryRunner.query(`DROP TABLE "customer_social_identities"`);
  }
}
