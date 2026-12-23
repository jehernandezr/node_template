import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Invoices gain the stored file of the archive that holds them, and a partial index over the ones still without one,
 * which the archive job walks across tenants. It is an expand step: the column is nullable and the release before
 * neither reads nor writes it.
 */
export class AddInvoiceArchive1796200400003 implements MigrationInterface {
  readonly name = 'AddInvoiceArchive1796200400003';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "invoices" ADD "archived_file_id" uuid`,
    );
    await queryRunner.query(
      `CREATE INDEX "invoices_unarchived_idx" ON "invoices" ("issued_at") WHERE "archived_file_id" IS NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "invoices_unarchived_idx"`);
    await queryRunner.query(
      `ALTER TABLE "invoices" DROP COLUMN "archived_file_id"`,
    );
  }
}
