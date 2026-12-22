import type { MigrationInterface, QueryRunner } from 'typeorm';

/** A stored document keeps the kind of legal record that set its lock; other files leave it empty. */
export class AddFileRecordClass1797000100001 implements MigrationInterface {
  readonly name = 'AddFileRecordClass1797000100001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "files" ADD "record_class" character varying(32)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "files" DROP COLUMN "record_class"`);
  }
}
