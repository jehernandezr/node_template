import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The long jobs of the service: work that lasts minutes or hours, with progress, checkpoint and cancellation. */
export class CreateLongJobs1794800001107 implements MigrationInterface {
  readonly name = 'CreateLongJobs1794800001107';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "long_jobs" ("job_id" text NOT NULL, "kind" text NOT NULL, "key" text, "payload" jsonb, "status" text NOT NULL, "progress_done" integer NOT NULL, "progress_total" integer, "checkpoint" jsonb, "attempts" integer NOT NULL, "cancel_requested" boolean NOT NULL, "last_error" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "heartbeat_at" TIMESTAMP WITH TIME ZONE, "finished_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "long_jobs_status_check" CHECK ("status" IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')), CONSTRAINT "PK_long_jobs" PRIMARY KEY ("job_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "long_jobs_queued_idx" ON "long_jobs" ("created_at") WHERE "status" = 'queued'`,
    );
    await queryRunner.query(
      `CREATE INDEX "long_jobs_running_idx" ON "long_jobs" ("heartbeat_at") WHERE "status" = 'running'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "long_jobs_key_idx" ON "long_jobs" ("key") WHERE "status" IN ('queued', 'running') AND "key" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "long_jobs_finished_idx" ON "long_jobs" ("finished_at") WHERE "finished_at" IS NOT NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."long_jobs_finished_idx"`);
    await queryRunner.query(`DROP INDEX "public"."long_jobs_key_idx"`);
    await queryRunner.query(`DROP INDEX "public"."long_jobs_running_idx"`);
    await queryRunner.query(`DROP INDEX "public"."long_jobs_queued_idx"`);
    await queryRunner.query(`DROP TABLE "long_jobs"`);
  }
}
