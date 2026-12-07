import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Copies identity's saga directory into the platform `saga_directory`, so the status of the sagas started before keeps
 * answering. `identity_sagas` stays until a later contract migration drops it.
 */
export class CopyIdentitySagasToSagaDirectory1795001200001 implements MigrationInterface {
  readonly name = 'CopyIdentitySagasToSagaDirectory1795001200001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `INSERT INTO "saga_directory" ("saga_id", "type", "tenant_id", "requested_by", "created_at") SELECT "saga_id", "saga", "tenant_id", "requested_by", "created_at" FROM "identity_sagas" ON CONFLICT ("saga_id") DO NOTHING`,
    );
  }

  async down(): Promise<void> {
    return Promise.resolve();
  }
}
