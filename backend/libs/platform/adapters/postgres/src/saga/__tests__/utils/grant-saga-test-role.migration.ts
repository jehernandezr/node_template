import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Grants the test login role what the service role holds, so the store runs subject to the saga row security. */
export class GrantSagaTestRole1795000999999 implements MigrationInterface {
  /** Login role the row security suite connects as. */
  static readonly APP_ROLE = 'saga_row_security_app';

  readonly name = 'GrantSagaTestRole1795000999999';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `GRANT USAGE ON SCHEMA "saga", "public" TO "${GrantSagaTestRole1795000999999.APP_ROLE}"`,
    );
    await queryRunner.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA "saga", "public" TO "${GrantSagaTestRole1795000999999.APP_ROLE}"`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `REVOKE ALL ON ALL TABLES IN SCHEMA "saga", "public" FROM "${GrantSagaTestRole1795000999999.APP_ROLE}"`,
    );
    await queryRunner.query(
      `REVOKE USAGE ON SCHEMA "saga", "public" FROM "${GrantSagaTestRole1795000999999.APP_ROLE}"`,
    );
  }
}
