import { SessionSetting } from '@platform/persistence';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Row security of the `saga` tables as the contract release turns it on: the tenant and maintenance policies on
 * `saga.instances`, and on `saga.step_log` a policy that shows a log entry only when its instance is visible. It also
 * grants the test login role what the service role holds, so the store runs subject to the policies.
 */
export class EnableSagaRowSecurity1795000000002 implements MigrationInterface {
  /** Login role the row security suite connects as. */
  static readonly APP_ROLE = 'saga_row_security_app';

  readonly name = 'EnableSagaRowSecurity1795000000002';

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
    `GRANT USAGE ON SCHEMA "saga", "public" TO "${EnableSagaRowSecurity1795000000002.APP_ROLE}"`,
    `GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA "saga", "public" TO "${EnableSagaRowSecurity1795000000002.APP_ROLE}"`,
  ];

  private static readonly DOWN: readonly string[] = [
    `REVOKE ALL ON ALL TABLES IN SCHEMA "saga", "public" FROM "${EnableSagaRowSecurity1795000000002.APP_ROLE}"`,
    `REVOKE USAGE ON SCHEMA "saga", "public" FROM "${EnableSagaRowSecurity1795000000002.APP_ROLE}"`,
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
