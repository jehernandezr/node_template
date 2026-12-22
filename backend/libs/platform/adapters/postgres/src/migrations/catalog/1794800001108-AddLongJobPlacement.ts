import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Where each long job runs: in a worker, or in a task started for it. The existing jobs run in a worker. */
export class AddLongJobPlacement1794800001108 implements MigrationInterface {
  readonly name = 'AddLongJobPlacement1794800001108';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "long_jobs" ADD "placement" text NOT NULL DEFAULT 'worker'`,
    );
    await queryRunner.query(
      `ALTER TABLE "long_jobs" ADD CONSTRAINT "long_jobs_placement_check" CHECK ("placement" IN ('worker', 'task'))`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "long_jobs" DROP CONSTRAINT "long_jobs_placement_check"`,
    );
    await queryRunner.query(`ALTER TABLE "long_jobs" DROP COLUMN "placement"`);
  }
}
