import type { MigrationInterface, QueryRunner } from 'typeorm';

export class DropTaskNotes1799000000000 implements MigrationInterface {
  readonly name = 'DropTaskNotes1799000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "notes"`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tasks" ADD "notes" text`);
  }
}
