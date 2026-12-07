import { MigrationPhase } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Contract step of moving identity's saga directory to the platform `saga_directory`: drops `identity_sagas`, which
 * no release has read or written since the previous deploy copied its rows.
 */
export class DropIdentitySagas1795001200002 implements MigrationInterface {
  readonly name = 'DropIdentitySagas1795001200002';
  readonly phase = MigrationPhase.Contract;

  /**
   * Drops `identity_sagas`.
   * @param queryRunner Runner of the catalog.
   * @returns Nothing.
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "identity_sagas"`);
  }

  /**
   * Recreates `identity_sagas` from `saga_directory`.
   * @param queryRunner Runner of the catalog.
   * @returns Nothing.
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "identity_sagas" ("saga_id" uuid NOT NULL, "saga" character varying(64) NOT NULL, "tenant_id" uuid NOT NULL, "requested_by" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "identity_sagas_pkey" PRIMARY KEY ("saga_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "identity_sagas_requested_by_idx" ON "identity_sagas" ("requested_by") `,
    );
    await queryRunner.query(
      `INSERT INTO "identity_sagas" ("saga_id", "saga", "tenant_id", "requested_by", "created_at") SELECT "saga_id", "type", "tenant_id", "requested_by", "created_at" FROM "saga_directory" WHERE "type" LIKE 'identity.%'`,
    );
  }
}
