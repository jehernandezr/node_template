import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Whom each session belongs to: platform staff (`api`) or a customer of a tenant's business (`customer`). */
export class AddSessionAudience1795000700001 implements MigrationInterface {
  readonly name = 'AddSessionAudience1795000700001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sessions" ADD "audience" character varying(16) NOT NULL DEFAULT 'api'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "audience"`);
  }
}
