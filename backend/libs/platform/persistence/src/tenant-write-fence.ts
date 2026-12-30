import { TenantId } from '@platform/kernel';
import { ShardingError, ShardingErrorCode } from '@platform/sharding';
import {
  IsNull,
  Not,
  Raw,
  type FindOperator,
  type DataSource,
  type EntityManager,
  type QueryRunner,
} from 'typeorm';
import { TenantWriteFenceEntity } from './entities/tenant-write-fence.entity.ts';
import { AdvisoryLock, EntityQueries } from './entity-queries.ts';

/** The parent row a child row takes its tenant from, as a tenant-move manifest's `ViaParent` selector names it. */
export interface TenantParent {
  /** Parent table, for example `users`. */
  readonly table: string;
  /** Parent column the child column points at, for example `id`. */
  readonly key: string;
  /** Parent column with the tenant, for example `home_tenant_id`. */
  readonly tenant: string;
}

/**
 * Write barrier of a tenant inside its shard, which guarantees that no write reaches the source
 * after the last round of a relocation. Each write transaction takes a shared advisory lock
 * per tenant before opening and checks whether the tenant has a row in `tenant_write_fences`; the relocation writes that row
 * and then takes the exclusive lock, which waits for the transactions that already entered to finish.
 *
 * The lock is session-level and is taken before `BEGIN`, and the check runs outside the transaction: so the check
 * always sees a row written before the lock was granted, with any isolation level.
 *
 * Maintenance tasks that walk all tenants of a shard take another shared lock, a single one per shard,
 * which the relocation also waits for: a maintenance task does not run on a shard with an unpivoted relocation, and it leaves out the
 * rows of the tenants that already left.
 *
 * Every method keys the barrier row and the lock on the lowercase `TenantId`, as the write path does, so a move that
 * names the tenant in upper case fences the same writes.
 */
export class TenantWriteFence {
  /** Space of the per-tenant advisory locks, to avoid colliding with other two-integer locks. */
  private static readonly LOCK_SPACE = 0x5446;
  private static readonly MAINTENANCE_LOCK = AdvisoryLock.inSpace(
    TenantWriteFence.LOCK_SPACE + 1,
    0,
  );
  private static readonly RETRY_AFTER_SECONDS = 1;

  /**
   * Find operator for the tenant column of a row that leaves out the tenants with a barrier on this shard, for
   * maintenance tasks: `{ tenantId: TenantWriteFence.unfencedTenant() }` in a `find`, `delete` or `update` criteria.
   * The column stays outside the subquery, so it binds to the row's table even when TypeORM leaves it unqualified; a
   * row without a tenant has no fence.
   * @returns The operator.
   */
  static unfencedTenant(): FindOperator<string> {
    return Raw(
      (column) =>
        `COALESCE((${column})::text, '') NOT IN (SELECT twf.tenant_id FROM tenant_write_fences twf)`,
    );
  }

  /**
   * Find operator for a column that points at a parent row, which leaves out the rows whose parent tenant has a
   * barrier on this shard: `{ userId: TenantWriteFence.unfencedVia(USERS) }`. A row whose parent is gone has no fence.
   * @param parent Parent table, the column the row points at and the column with the tenant.
   * @returns The operator.
   */
  static unfencedVia(parent: TenantParent): FindOperator<string> {
    return Raw(
      (column) =>
        `COALESCE((SELECT p."${parent.tenant}" FROM "${parent.table}" p WHERE p."${parent.key}" = (${column}))::text, '') NOT IN (SELECT twf.tenant_id FROM tenant_write_fences twf)`,
    );
  }

  /**
   * Takes the tenant's shared lock in the session and checks that the tenant has no barrier.
   * @param runner Session of the write.
   * @param tenantId Tenant written.
   * @throws ShardingError `TenantMigrating` if it has one; in that case it has already released the lock.
   */
  async admit(runner: QueryRunner, tenantId: string): Promise<void> {
    await EntityQueries.lock(runner, TenantWriteFence.lockOf(tenantId), {
      shared: true,
    });
    let fenced: boolean;
    try {
      fenced = await this.isRaised(runner, tenantId);
    } catch (error) {
      await this.leave(runner, tenantId);
      throw error;
    }
    if (fenced) {
      await this.leave(runner, tenantId);
      throw TenantWriteFence.migrating({ tenantId });
    }
  }

  /**
   * Releases the shared lock that `admit` took in the same session.
   * @param runner Session of the write.
   * @param tenantId Tenant written.
   */
  async leave(runner: QueryRunner, tenantId: string): Promise<void> {
    await EntityQueries.unlock(runner, TenantWriteFence.lockOf(tenantId), {
      shared: true,
    });
  }

  /**
   * Inside a maintenance transaction: takes the shard maintenance lock until the end of the
   * transaction and checks that no relocation is halfway through on it.
   * @param manager Manager of the maintenance transaction.
   * @throws ShardingError `TenantMigrating` if some tenant has an unpivoted barrier; the maintenance is repeated in
   *   the next run.
   */
  async enterMaintenance(manager: EntityManager): Promise<void> {
    await EntityQueries.lock(manager, TenantWriteFence.MAINTENANCE_LOCK, {
      shared: true,
      transaction: true,
    });
    const moving = await manager.findOne(TenantWriteFenceEntity, {
      where: { switchedAt: IsNull() },
      select: { tenantId: true },
    });
    if (moving !== null) {
      throw TenantWriteFence.migrating({ tenantId: moving.tenantId });
    }
  }

  /**
   * Raises the tenant barrier for the relocation and waits for the write transactions and the
   * maintenance tasks that had already entered to finish. On return, no write of the tenant can reach this shard.
   * Idempotent; if the tenant had the barrier of a previous relocation, it becomes this one's.
   * @param dataSource Source shard.
   * @param tenantId Moving tenant.
   * @param moveId Relocation.
   */
  async raise(
    dataSource: DataSource,
    tenantId: string,
    moveId: string,
  ): Promise<void> {
    const runner = dataSource.createQueryRunner('master');
    try {
      await runner.manager.transaction(async (manager) => {
        const key = TenantWriteFence.key(tenantId);
        const raised = { moveId, createdAt: () => 'now()', switchedAt: null };
        await EntityQueries.insertIfAbsent(manager, TenantWriteFenceEntity, {
          tenantId: key,
          ...raised,
        });
        await manager.update(
          TenantWriteFenceEntity,
          { tenantId: key, moveId: Not(moveId) },
          raised,
        );
      });
      await TenantWriteFence.waitFor(runner, TenantWriteFence.lockOf(tenantId));
      await TenantWriteFence.waitFor(runner, TenantWriteFence.MAINTENANCE_LOCK);
    } finally {
      await runner.release();
    }
  }

  /**
   * Records that the relocation already pivoted: the tenant lives on another shard and its rows here only await cleanup.
   * @param dataSource Source shard.
   * @param tenantId Moved tenant.
   * @param moveId Relocation.
   */
  async markSwitched(
    dataSource: DataSource,
    tenantId: string,
    moveId: string,
  ): Promise<void> {
    await dataSource.manager.update(
      TenantWriteFenceEntity,
      {
        tenantId: TenantWriteFence.key(tenantId),
        moveId,
        switchedAt: IsNull(),
      },
      { switchedAt: () => 'now()' },
    );
  }

  /**
   * Undoes `markSwitched`: the relocation pointed back to this shard before reopening writes.
   * @param dataSource Source shard.
   * @param tenantId Moved tenant.
   * @param moveId Relocation.
   */
  async unmarkSwitched(
    dataSource: DataSource,
    tenantId: string,
    moveId: string,
  ): Promise<void> {
    await dataSource.manager.update(
      TenantWriteFenceEntity,
      { tenantId: TenantWriteFence.key(tenantId), moveId },
      { switchedAt: null },
    );
  }

  /**
   * Returns the relocation that raised the tenant barrier on this shard, or `null` if there is no barrier.
   * @param dataSource Shard to read.
   * @param tenantId Tenant to check.
   * @returns The move id, or `null`.
   */
  async raisedBy(
    dataSource: DataSource,
    tenantId: string,
  ): Promise<string | null> {
    return TenantWriteFence.moveOf(dataSource, tenantId, false);
  }

  /**
   * Returns the relocation that raised a barrier here and has not pivoted yet, or `null` if none is in flight.
   * @param dataSource Shard to read.
   * @param tenantId Tenant to check.
   * @returns The move id, or `null`.
   */
  async unswitchedBy(
    dataSource: DataSource,
    tenantId: string,
  ): Promise<string | null> {
    return TenantWriteFence.moveOf(dataSource, tenantId, true);
  }

  /**
   * Lowers the barrier raised by that relocation, for example when canceling it or cleaning up the source. Idempotent.
   * @param dataSource Shard of the barrier.
   * @param tenantId Tenant of the barrier.
   * @param moveId Relocation that raised it.
   */
  async lower(
    dataSource: DataSource,
    tenantId: string,
    moveId: string,
  ): Promise<void> {
    await dataSource.manager.delete(TenantWriteFenceEntity, {
      tenantId: TenantWriteFence.key(tenantId),
      moveId,
    });
  }

  /**
   * Lowers any barrier of the tenant, the one from a previous relocation that moved it off this shard to which it now returns.
   * @param dataSource Shard of the barrier.
   * @param tenantId Tenant of the barrier.
   */
  async lowerAny(dataSource: DataSource, tenantId: string): Promise<void> {
    await dataSource.manager.delete(TenantWriteFenceEntity, {
      tenantId: TenantWriteFence.key(tenantId),
    });
  }

  private async isRaised(
    runner: QueryRunner,
    tenantId: string,
  ): Promise<boolean> {
    return runner.manager.existsBy(TenantWriteFenceEntity, {
      tenantId: TenantWriteFence.key(tenantId),
    });
  }

  /** The lowercase tenant id that keys the barrier row and the advisory lock, as the write path keys them. */
  private static key(tenantId: string): string {
    return TenantId.from(tenantId).value;
  }

  /** The advisory lock of the tenant, keyed like its barrier row. */
  private static lockOf(tenantId: string): AdvisoryLock {
    return AdvisoryLock.inSpace(
      TenantWriteFence.LOCK_SPACE,
      TenantWriteFence.key(tenantId),
    );
  }

  /** The move of the tenant barrier, only while it has not pivoted when `unswitched` says so, or `null`. */
  private static async moveOf(
    dataSource: DataSource,
    tenantId: string,
    unswitched: boolean,
  ): Promise<string | null> {
    const fence = await dataSource.manager.findOneBy(TenantWriteFenceEntity, {
      tenantId: TenantWriteFence.key(tenantId),
      ...(unswitched ? { switchedAt: IsNull() } : {}),
    });
    return fence?.moveId ?? null;
  }

  /** Takes the exclusive lock and releases it: returns when nobody holds the shared one anymore. */
  private static async waitFor(
    runner: QueryRunner,
    lock: AdvisoryLock,
  ): Promise<void> {
    await EntityQueries.lock(runner, lock);
    await EntityQueries.unlock(runner, lock);
  }

  private static migrating(details: { tenantId: string }): ShardingError {
    return new ShardingError(
      ShardingErrorCode.TenantMigrating,
      'Tenant is migrating; its writes moved to another shard',
      {
        details: {
          ...details,
          retryAfterSeconds: TenantWriteFence.RETRY_AFTER_SECONDS,
        },
      },
    );
  }
}
