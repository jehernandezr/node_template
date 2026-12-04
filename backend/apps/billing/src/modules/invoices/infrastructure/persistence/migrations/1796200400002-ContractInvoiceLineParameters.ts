import { MigrationPhase } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Invoice lines hold the parameters of their text instead of the text: the plan name of a `plan` line, and the metric
 * and quantity of a `usage` line; the client renders the text in the reader's language. It reads the parameters of the
 * stored lines from the shape of their former text (the plan line names the plan before a comma, the adjustment has
 * no comma, the usage line names the metric before a colon and the quantity after it), then drops the text. It is a
 * contract step: every release that runs with it writes the parameters.
 */
export class ContractInvoiceLineParameters1796200400002 implements MigrationInterface {
  readonly name = 'ContractInvoiceLineParameters1796200400002';
  readonly phase = MigrationPhase.Contract;

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "invoice_lines" ADD "plan_name" character varying(120), ADD "metric" character varying(16), ADD "quantity" bigint`,
    );
    await queryRunner.query(
      `UPDATE "invoice_lines" SET "kind" = 'plan', "plan_name" = substring("description" from '^\\S+ (.*), \\S+ \\S+ \\S+$') WHERE "kind" = 'fixed_fee' AND "description" LIKE '%, %'`,
    );
    await queryRunner.query(
      `UPDATE "invoice_lines" SET "kind" = 'plan_change' WHERE "kind" = 'fixed_fee'`,
    );
    await queryRunner.query(
      `UPDATE "invoice_lines" SET "metric" = substring("description" from '^\\S+ \\S+ (\\S+): '), "quantity" = substring("description" from ': (\\d+) ')::bigint WHERE "kind" = 'usage'`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_lines" DROP COLUMN "description"`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "invoice_lines" ADD "description" character varying(200)`,
    );
    await queryRunner.query(
      `UPDATE "invoice_lines" SET "description" = concat_ws(' ', "kind", "plan_name", "metric", "quantity"::text), "kind" = CASE WHEN "kind" = 'usage' THEN 'usage' ELSE 'fixed_fee' END`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_lines" ALTER COLUMN "description" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_lines" DROP COLUMN "plan_name", DROP COLUMN "metric", DROP COLUMN "quantity"`,
    );
  }
}
