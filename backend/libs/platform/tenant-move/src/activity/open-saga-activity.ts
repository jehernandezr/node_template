import { SagaStatus } from '@platform/saga';
import type { ShardLocation } from '@platform/persistence';
import type { TenantSession } from '../transfer/batch/tenant-session.ts';
import type { ShardConnections } from '../transfer/typeorm/shard-connections.ts';
import { TenantMoveActivity } from '../application/tenant-move-activity.ts';

/**
 * The tenant sagas that are still running, waiting for a retry or compensating on the shard. Their log travels with the
 * tenant, but a half-finished saga would keep writing to the source after the last round. The count runs in a session of
 * the tenant, so row security on the `saga` tables does not hide its sagas.
 */
export class OpenSagaActivity extends TenantMoveActivity {
  private static readonly OPEN: readonly SagaStatus[] = [
    SagaStatus.Running,
    SagaStatus.Suspended,
    SagaStatus.Compensating,
  ];

  constructor(
    private readonly connections: ShardConnections,
    private readonly session: TenantSession,
  ) {
    super();
  }

  /** How many sagas of the tenant are running, suspended or compensating on the shard. */
  override async openWork(
    shard: ShardLocation,
    tenantId: string,
  ): Promise<number> {
    const dataSource = await this.connections.get(shard);
    const rows: { open: string }[] = await this.session.run(
      dataSource,
      tenantId,
      (runner) =>
        runner.query(
          'SELECT count(*)::text AS open FROM "saga"."instances" WHERE "tenant_id"::text = $1 AND "status" = ANY($2::text[])',
          [tenantId, [...OpenSagaActivity.OPEN]],
        ),
    );
    return Number(rows[0]?.open ?? 0);
  }
}
