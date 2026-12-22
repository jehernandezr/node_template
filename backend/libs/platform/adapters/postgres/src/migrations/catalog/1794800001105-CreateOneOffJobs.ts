import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The one-off jobs of the service: work that runs once at a given time. */
export class CreateOneOffJobs1794800001105 implements MigrationInterface {
  readonly name = 'CreateOneOffJobs1794800001105';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "one_off_jobs" ("job_id" text NOT NULL, "kind" text NOT NULL, "key" text, "payload" jsonb, "due_at" TIMESTAMP WITH TIME ZONE NOT NULL, "attempts" integer NOT NULL, "status" text NOT NULL, "last_error" text, "finished_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "one_off_jobs_status_check" CHECK ("status" IN ('pending', 'done', 'failed')), CONSTRAINT "PK_one_off_jobs" PRIMARY KEY ("job_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "one_off_jobs_due_idx" ON "one_off_jobs" ("due_at") WHERE "status" = 'pending'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "one_off_jobs_key_idx" ON "one_off_jobs" ("key") WHERE "status" = 'pending' AND "key" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "one_off_jobs_finished_idx" ON "one_off_jobs" ("finished_at") WHERE "finished_at" IS NOT NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."one_off_jobs_finished_idx"`);
    await queryRunner.query(`DROP INDEX "public"."one_off_jobs_key_idx"`);
    await queryRunner.query(`DROP INDEX "public"."one_off_jobs_due_idx"`);
    await queryRunner.query(`DROP TABLE "one_off_jobs"`);
  }
}
