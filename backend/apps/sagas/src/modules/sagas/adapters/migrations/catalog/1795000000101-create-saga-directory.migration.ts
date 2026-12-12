import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The catalog directory of tracked sagas: where each one lives and who requested it. */
export class CreateSagaDirectory1795000000101 implements MigrationInterface {
  readonly name = 'CreateSagaDirectory1795000000101';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "saga_directory" ("saga_id" uuid NOT NULL, "type" character varying(64) NOT NULL, "tenant_id" uuid NOT NULL, "requested_by" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "saga_directory_pkey" PRIMARY KEY ("saga_id"))`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "saga_directory"`);
  }
}
