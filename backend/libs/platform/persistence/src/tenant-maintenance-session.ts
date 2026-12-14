import { ShardingError, ShardingErrorCode } from '@platform/sharding';
import type { EntityManager } from 'typeorm';
import { EntityQueries } from './entity-queries.ts';
import { SessionSetting } from './enums.ts';
import { PersistenceErrorCode } from './errors/persistence-error-code.enum.ts';
import { PersistenceError } from './errors/persistence-error.ts';
import type { AcrossShards } from './across-shards.ts';
import type { AcrossShardsOptions } from './model/across-shards-options.ts';
import type { AcrossShardsResult } from './model/across-shards-result.ts';
import type { TenantWriteFence } from './tenant-write-fence.ts';

/**
 * Maintenance transaction over a whole shard: marks the session so that the maintenance policy
 * of the tenant tables (`TenantIsolationSql.allowMaintenance`) lets it see and change the rows of all
 * tenants. The mark lives only inside that transaction.
 *
 * It also enters through the relocation barrier (`TenantWriteFence.enterMaintenance`): fails with `TENANT_MIGRATING` if a
 * relocation is halfway through on the shard, and the relocation waits for the one that already entered to finish. The
 * maintenance queries leave out the rows of tenants that already left with `TenantWriteFence.unfencedTenant`.
 *
 * `everyShard` runs the same work on every shard of the service, each in its own maintenance transaction.
 */
export class TenantMaintenanceSession {
  constructor(
    private readonly fence: TenantWriteFence,
    private readonly shards: AcrossShards,
  ) {}

  /**
   * Runs maintenance work on every shard of the service, each in a maintenance transaction (`run`). A down shard is
   * reported in `failures`, never thrown.
   * @param fn Work on one shard.
   * @param options Deadline and concurrency of the pass.
   * @returns The result of each shard and the failed shards.
   */
  everyShard<T>(
    fn: (manager: EntityManager) => Promise<T>,
    options?: AcrossShardsOptions,
  ): Promise<AcrossShardsResult<T>> {
    return this.shards.run(
      (connection) => this.run(connection.dataSource.manager, fn),
      options,
    );
  }

  /**
   * Runs work on every shard of the service beside the moves (`runBesideMoves`).
   * @param fn Work on one shard.
   * @param options Deadline and concurrency of the pass.
   * @returns The result of each shard and the failed shards.
   */
  everyShardBesideMoves<T>(
    fn: (manager: EntityManager) => Promise<T>,
    options?: AcrossShardsOptions,
  ): Promise<AcrossShardsResult<T>> {
    return this.shards.run(
      (connection) => this.runBesideMoves(connection.dataSource.manager, fn),
      options,
    );
  }

  /**
   * The rows every shard answered, in shard order.
   * @param outcome Result of a pass whose work returns rows.
   * @returns The rows of the shards that answered.
   */
  static rows<T>(outcome: AcrossShardsResult<readonly T[]>): T[] {
    return outcome.results.flatMap((result) => result.value);
  }

  /**
   * The sum of the counts every shard answered, such as the rows each one deleted.
   * @param outcome Result of a pass whose work returns a count.
   * @returns The total of the shards that answered.
   */
  static total(outcome: AcrossShardsResult<number>): number {
    return outcome.results.reduce((total, result) => total + result.value, 0);
  }

  /**
   * Runs maintenance work across tenants with the row security bypass of the maintenance session.
   * @param manager Manager of the transaction.
   * @param fn Work to run.
   * @returns What `fn` returns.
   */
  async run<T>(
    manager: EntityManager,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return manager.transaction(async (transaction) => {
      await TenantMaintenanceSession.markMaintenance(transaction);
      await this.fence.enterMaintenance(transaction);
      return fn(transaction);
    });
  }

  /**
   * Runs work across tenants that must keep running while a move is halfway through on the shard, such as finding the
   * sagas to recover, among them the saga of the move itself. It does not enter through the relocation barrier, so it
   * neither waits for a move nor makes one wait: `fn` leaves out the rows of fenced tenants with
   * `TenantWriteFence.unfencedTenant`.
   * @param manager Manager of the transaction.
   * @param fn Work to run.
   * @returns What `fn` returns.
   */
  async runBesideMoves<T>(
    manager: EntityManager,
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return manager.transaction(async (transaction) => {
      await TenantMaintenanceSession.markMaintenance(transaction);
      return fn(transaction);
    });
  }

  /**
   * For maintenance that must reach every shard, such as marking a user erased: besides `requireEveryShard`, fails
   * when a shard was down so the caller repeats the whole pass.
   * @param outcome Result of the pass over the shards.
   * @throws ShardingError `TenantMigrating` if some shard did not run because of a relocation.
   * @throws PersistenceError `ShardsUnavailable` if some shard could not be reached.
   */
  static requireAllShards<T>(outcome: AcrossShardsResult<T>): void {
    TenantMaintenanceSession.requireEveryShard(outcome);
    if (outcome.failures.length > 0) {
      throw new PersistenceError(
        PersistenceErrorCode.ShardsUnavailable,
        'A maintenance pass did not reach every shard; repeat it later',
        { details: { shards: outcome.failures.map(({ shard }) => shard) } },
      );
    }
  }

  /**
   * For maintenance tasks that nobody repeats on their own, such as deleting a user's data: if a shard did not run
   * because it had a relocation halfway through, fails so the caller repeats it.
   * @param outcome Result of the pass over the shards.
   * @throws ShardingError `TenantMigrating` if some shard did not run because of a relocation.
   */
  static requireEveryShard<T>(outcome: AcrossShardsResult<T>): void {
    const migrating = outcome.failures.find(
      (failure) => failure.code === ShardingErrorCode.TenantMigrating,
    );
    if (migrating !== undefined) {
      throw new ShardingError(
        ShardingErrorCode.TenantMigrating,
        'A shard is in the middle of a tenant move; repeat the maintenance later',
        { details: { shard: migrating.shard } },
      );
    }
  }

  private static async markMaintenance(manager: EntityManager): Promise<void> {
    await EntityQueries.setLocal(manager, SessionSetting.Maintenance, 'on');
  }
}
