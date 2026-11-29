import { MigrationPhase } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ContractTaskNotes1799000000001 implements MigrationInterface {
  readonly name = 'ContractTaskNotes1799000000001';
  readonly phase = MigrationPhase.Contract;

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "notes"`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tasks" ADD "notes" text`);
  }
}
