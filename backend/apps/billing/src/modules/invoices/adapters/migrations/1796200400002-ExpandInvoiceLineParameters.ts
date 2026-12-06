import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Invoice lines gain the parameters of their text: the plan name of a `plan` line, and the metric and quantity of a
 * `usage` line; the client renders the text in the reader's language. It reads the parameters of the stored lines from
 * the shape of their text (the plan line names the plan before a comma, the adjustment has no comma, the usage line
 * names the metric before a colon and the quantity after it) and gives the former `fixed_fee` lines their kind. It is
 * an expand step: `description` stays, and the code keeps writing it for the release before, which reads it.
 */
export class ExpandInvoiceLineParameters1796200400002 implements MigrationInterface {
  readonly name = 'ExpandInvoiceLineParameters1796200400002';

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
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "invoice_lines" SET "kind" = 'fixed_fee' WHERE "kind" IN ('plan', 'plan_change')`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_lines" DROP COLUMN "plan_name", DROP COLUMN "metric", DROP COLUMN "quantity"`,
    );
  }
}
