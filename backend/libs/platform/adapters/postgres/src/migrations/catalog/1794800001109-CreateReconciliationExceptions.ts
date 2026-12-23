import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The exceptions of the service's reconciliations: unmatched movements with their owner and resolution. */
export class CreateReconciliationExceptions1794800001109 implements MigrationInterface {
  readonly name = 'CreateReconciliationExceptions1794800001109';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "reconciliation_exceptions" ("exception_id" text NOT NULL, "run" text NOT NULL, "side" text NOT NULL, "movement_id" text NOT NULL, "amount" text NOT NULL, "currency" text NOT NULL, "movement_date" TIMESTAMP WITH TIME ZONE NOT NULL, "reference" text, "counterparty" text, "status" text NOT NULL, "owner_id" text, "resolution" text, "resolved_by" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "resolved_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "reconciliation_exceptions_status_check" CHECK ("status" IN ('open', 'resolved')), CONSTRAINT "reconciliation_exceptions_side_check" CHECK ("side" IN ('internal', 'external')), CONSTRAINT "PK_reconciliation_exceptions" PRIMARY KEY ("exception_id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "reconciliation_exceptions_movement_idx" ON "reconciliation_exceptions" ("run", "side", "movement_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "reconciliation_exceptions_open_idx" ON "reconciliation_exceptions" ("created_at") WHERE "status" = 'open'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."reconciliation_exceptions_open_idx"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."reconciliation_exceptions_movement_idx"`,
    );
    await queryRunner.query(`DROP TABLE "reconciliation_exceptions"`);
  }
}
