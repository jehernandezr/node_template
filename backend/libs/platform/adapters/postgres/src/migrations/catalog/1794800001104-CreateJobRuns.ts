import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The history of the scheduled job runs of the service. */
export class CreateJobRuns1794800001104 implements MigrationInterface {
  readonly name = 'CreateJobRuns1794800001104';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "job_runs" ("run_id" text NOT NULL, "job" text NOT NULL, "trigger" text NOT NULL, "result" text NOT NULL, "started_at" TIMESTAMP WITH TIME ZONE NOT NULL, "finished_at" TIMESTAMP WITH TIME ZONE NOT NULL, "failed_items" integer NOT NULL, "error" text, CONSTRAINT "PK_job_runs" PRIMARY KEY ("run_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "job_runs_job_started_at_idx" ON "job_runs" ("job", "started_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "job_runs_started_at_idx" ON "job_runs" ("started_at") `,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."job_runs_started_at_idx"`);
    await queryRunner.query(
      `DROP INDEX "public"."job_runs_job_started_at_idx"`,
    );
    await queryRunner.query(`DROP TABLE "job_runs"`);
  }
}
