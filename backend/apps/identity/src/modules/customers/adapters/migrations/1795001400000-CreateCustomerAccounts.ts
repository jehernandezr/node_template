import {
  auditTriggerSql,
  dropAuditTriggerSql,
  TenantIsolationSql,
} from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The accounts of each business's customers, unique by email within the business and isolated by `tenant_id`. */
export class CreateCustomerAccounts1795001400000 implements MigrationInterface {
  readonly name = 'CreateCustomerAccounts1795001400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "customer_accounts" ("id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "created_by" character varying(64), "updated_by" character varying(64), "email" character varying(254) NOT NULL, "display_name" character varying(120) NOT NULL, "locale" character varying(35) NOT NULL, "status" character varying(32) NOT NULL, "password_hash" text NOT NULL, "email_verified_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "customer_accounts_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "customer_accounts_tenant_email_key" ON "customer_accounts" ("tenant_id", "email")`,
    );
    for (const statement of auditTriggerSql('customer_accounts', {
      exclude: ['password_hash'],
    })) {
      await queryRunner.query(statement);
    }
    for (const statement of TenantIsolationSql.enable('customer_accounts')) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of TenantIsolationSql.disable('customer_accounts')) {
      await queryRunner.query(statement);
    }
    await queryRunner.query(dropAuditTriggerSql('customer_accounts'));
    await queryRunner.query(`DROP TABLE "customer_accounts"`);
  }
}
