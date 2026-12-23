import { TenantIsolationSql } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const BASE =
  '"id" uuid NOT NULL, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "created_by" character varying(64), "updated_by" character varying(64)';

const TABLES = [
  'ledger_accounts',
  'ledger_entries',
  'ledger_lines',
  'ledger_daily_totals',
  'ledger_periods',
] as const;

/**
 * The double-entry book of `@platform/ledger` in a service's shards, with RLS per tenant: the chart, the journal and its
 * lines, the totals per account and day, and the last closed day. A service that keeps a book adds it to its shard
 * migrations.
 */
export class CreateLedgerTables1794800001201 implements MigrationInterface {
  readonly name = 'CreateLedgerTables1794800001201';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "ledger_accounts" (${BASE}, "code" character varying(40) NOT NULL, "name" character varying(120) NOT NULL, "normal_side" character varying(6) NOT NULL, "currency" character varying(3) NOT NULL, CONSTRAINT "ledger_accounts_pkey" PRIMARY KEY ("id"), CONSTRAINT "ledger_accounts_normal_side_check" CHECK ("normal_side" IN ('debit', 'credit')))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "ledger_accounts_tenant_code_key" ON "ledger_accounts" ("tenant_id", "code") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ledger_entries" (${BASE}, "value_date" date NOT NULL, "description" character varying(200) NOT NULL, "reference" character varying(100), "reversal_of" uuid, "reversed_by" uuid, "posted_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "ledger_entries_tenant_value_date_idx" ON "ledger_entries" ("tenant_id", "value_date") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "ledger_entries_tenant_reversal_of_key" ON "ledger_entries" ("tenant_id", "reversal_of") WHERE "reversal_of" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "ledger_lines" (${BASE}, "entry_id" uuid NOT NULL, "position" integer NOT NULL, "account_code" character varying(40) NOT NULL, "side" character varying(6) NOT NULL, "amount_minor" bigint NOT NULL, CONSTRAINT "ledger_lines_pkey" PRIMARY KEY ("id"), CONSTRAINT "ledger_lines_entry_fkey" FOREIGN KEY ("entry_id") REFERENCES "ledger_entries"("id") ON DELETE CASCADE, CONSTRAINT "ledger_lines_side_check" CHECK ("side" IN ('debit', 'credit')), CONSTRAINT "ledger_lines_amount_check" CHECK ("amount_minor" > 0))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "ledger_lines_entry_position_key" ON "ledger_lines" ("tenant_id", "entry_id", "position") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ledger_daily_totals" (${BASE}, "account_code" character varying(40) NOT NULL, "day" date NOT NULL, "debit_minor" bigint NOT NULL, "credit_minor" bigint NOT NULL, CONSTRAINT "ledger_daily_totals_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "ledger_daily_totals_tenant_account_day_key" ON "ledger_daily_totals" ("tenant_id", "account_code", "day") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ledger_periods" (${BASE}, "closed_through" date NOT NULL, CONSTRAINT "ledger_periods_pkey" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "ledger_periods_tenant_key" ON "ledger_periods" ("tenant_id") `,
    );
    for (const table of TABLES) {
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
      await queryRunner.query(`DROP TABLE "${table}"`);
    }
  }
}
