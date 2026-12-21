import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The feature flag rules an operator sets for the service. */
export class CreateFeatureFlags1794800001106 implements MigrationInterface {
  readonly name = 'CreateFeatureFlags1794800001106';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "feature_flags" ("flag" text NOT NULL, "enabled" boolean NOT NULL, "rollout_percent" integer NOT NULL, "users" text array, "tenants" text array, "plans" text array, "groups" text array, "variant" text, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "feature_flags_rollout_percent_check" CHECK ("rollout_percent" BETWEEN 0 AND 100), CONSTRAINT "PK_feature_flags" PRIMARY KEY ("flag"))`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "feature_flags"`);
  }
}
