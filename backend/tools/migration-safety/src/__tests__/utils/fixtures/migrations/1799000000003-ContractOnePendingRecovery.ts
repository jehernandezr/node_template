import { MigrationPhase } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ContractOnePendingRecovery1799000000003 implements MigrationInterface {
  readonly name = 'ContractOnePendingRecovery1799000000003';
  readonly phase = MigrationPhase.Contract;

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE UNIQUE INDEX "mfa_recoveries_one_pending_key" ON "mfa_recoveries" ("user_id") WHERE "status" = 'pending'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."mfa_recoveries_one_pending_key"`,
    );
  }
}
