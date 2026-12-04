import { MigrationPhase, SessionSetting } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Row security of the `saga` tables (ADR 0029): the tenant and maintenance policies on `saga.instances`, and on
 * `saga.step_log` a policy that shows a log entry only when its instance is visible. It is a contract step: every
 * release that runs with it reads the saga tables inside a tenant session or a maintenance session.
 */
export class EnableSagaRowSecurity1795000000002 implements MigrationInterface {
  readonly name = 'EnableSagaRowSecurity1795000000002';
  readonly phase = MigrationPhase.Contract;

  private static readonly TENANT = `"tenant_id"::text = nullif(current_setting('${SessionSetting.TenantId}', true), '')`;
  private static readonly MAINTENANCE = `current_setting('${SessionSetting.Maintenance}', true) = 'on'`;
  private static readonly VISIBLE_INSTANCE =
    'EXISTS (SELECT 1 FROM "saga"."instances" "i" WHERE "i"."id" = "saga_id")';

  private static readonly UP: readonly string[] = [
    'ALTER TABLE "saga"."instances" ENABLE ROW LEVEL SECURITY',
    'ALTER TABLE "saga"."instances" FORCE ROW LEVEL SECURITY',
    `CREATE POLICY "instances_tenant_isolation" ON "saga"."instances" USING (${EnableSagaRowSecurity1795000000002.TENANT}) WITH CHECK (${EnableSagaRowSecurity1795000000002.TENANT})`,
    `CREATE POLICY "instances_maintenance" ON "saga"."instances" USING (${EnableSagaRowSecurity1795000000002.MAINTENANCE}) WITH CHECK (${EnableSagaRowSecurity1795000000002.MAINTENANCE})`,
    'ALTER TABLE "saga"."step_log" ENABLE ROW LEVEL SECURITY',
    'ALTER TABLE "saga"."step_log" FORCE ROW LEVEL SECURITY',
    `CREATE POLICY "step_log_instance_isolation" ON "saga"."step_log" USING (${EnableSagaRowSecurity1795000000002.VISIBLE_INSTANCE}) WITH CHECK (${EnableSagaRowSecurity1795000000002.VISIBLE_INSTANCE})`,
  ];

  /** Inverses of `UP`, the log first. */
  private static readonly DOWN: readonly string[] = [
    'DROP POLICY IF EXISTS "step_log_instance_isolation" ON "saga"."step_log"',
    'ALTER TABLE "saga"."step_log" NO FORCE ROW LEVEL SECURITY',
    'ALTER TABLE "saga"."step_log" DISABLE ROW LEVEL SECURITY',
    'DROP POLICY IF EXISTS "instances_maintenance" ON "saga"."instances"',
    'DROP POLICY IF EXISTS "instances_tenant_isolation" ON "saga"."instances"',
    'ALTER TABLE "saga"."instances" NO FORCE ROW LEVEL SECURITY',
    'ALTER TABLE "saga"."instances" DISABLE ROW LEVEL SECURITY',
  ];

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const statement of EnableSagaRowSecurity1795000000002.UP) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of EnableSagaRowSecurity1795000000002.DOWN) {
      await queryRunner.query(statement);
    }
  }
}
