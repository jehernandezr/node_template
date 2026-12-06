import type { MigrationInterface, QueryRunner } from 'typeorm';

/** `user_erasures`: the users a service hides until its purge, in every shard. */
export class CreateUserErasures1794800001007 implements MigrationInterface {
  readonly name = 'CreateUserErasures1794800001007';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "user_erasures" ("user_id" uuid NOT NULL, "home_tenant_id" uuid NOT NULL, "erased_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_user_erasures" PRIMARY KEY ("user_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "user_erasures_erased_at_idx" ON "user_erasures" ("erased_at")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "user_erasures"`);
  }
}
