import type { MigrationInterface, QueryRunner } from 'typeorm';

/** The saga directory in the catalog of the saga log: where each saga lives, who requested it and its idempotency key. */
export class CreateSagaDirectory1795000000101 implements MigrationInterface {
  readonly name = 'CreateSagaDirectory1795000000101';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "saga_directory" ("saga_id" uuid NOT NULL, "type" character varying(120) NOT NULL, "tenant_id" uuid NOT NULL, "requested_by" character varying(200), "idempotency_key" character varying(200), "logical_shard" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "saga_directory_pkey" PRIMARY KEY ("saga_id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "saga_directory_tenant_key_uq" ON "saga_directory" ("tenant_id", "idempotency_key") WHERE "idempotency_key" IS NOT NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "saga_directory"`);
  }
}
