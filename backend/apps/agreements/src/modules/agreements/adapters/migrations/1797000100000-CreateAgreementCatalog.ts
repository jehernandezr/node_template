import type { MigrationInterface, QueryRunner } from 'typeorm';

/** `agreements` and their immutable `agreement_versions`, in the catalog. */
export class CreateAgreementCatalog1797000100000 implements MigrationInterface {
  readonly name = 'CreateAgreementCatalog1797000100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "agreements" ("id" uuid NOT NULL, "key" character varying(64) NOT NULL, "type" character varying(32) NOT NULL, "subject" character varying(8) NOT NULL, "requirement" character varying(16) NOT NULL, "revocable" boolean NOT NULL, "title" character varying(200) NOT NULL, "method" character varying(32) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "agreements_pkey" PRIMARY KEY ("id"), CONSTRAINT "agreements_key_key" UNIQUE ("key"), CONSTRAINT "agreements_subject_check" CHECK ("subject" IN ('user', 'tenant')), CONSTRAINT "agreements_requirement_check" CHECK ("requirement" IN ('blocking', 'optional')), CONSTRAINT "agreements_method_check" CHECK ("method" IN ('click', 'code', 'device_signature')))`,
    );
    await queryRunner.query(
      `CREATE TABLE "agreement_versions" ("id" uuid NOT NULL, "agreement_id" uuid NOT NULL, "version" integer NOT NULL, "file_id" uuid NOT NULL, "sha256" character varying(44) NOT NULL, "language" character varying(35) NOT NULL, "effective_at" TIMESTAMP WITH TIME ZONE NOT NULL, "change" character varying(8) NOT NULL, "grace_days" integer NOT NULL, "audiences" jsonb NOT NULL, "published_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "agreement_versions_pkey" PRIMARY KEY ("id"), CONSTRAINT "agreement_versions_agreement_version_key" UNIQUE ("agreement_id", "version"), CONSTRAINT "agreement_versions_agreement_fkey" FOREIGN KEY ("agreement_id") REFERENCES "agreements" ("id"), CONSTRAINT "agreement_versions_change_check" CHECK ("change" IN ('major', 'minor')), CONSTRAINT "agreement_versions_grace_check" CHECK ("grace_days" >= 0))`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "agreement_versions"`);
    await queryRunner.query(`DROP TABLE "agreements"`);
  }
}
