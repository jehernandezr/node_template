import type { UserRef } from '@contracts/platform';
import { AcrossShards, TenantMaintenanceSession } from '@platform/persistence';
import { In, LessThan, type EntityManager } from 'typeorm';
import { UserErasureEntity } from '../entities/user-erasure.entity.js';

/**
 * The users a service hides until its purge (soft erase). The mark lives in every shard of the service, so any read
 * can check it in its own shard. A restore takes it away; the service's purge job erases the data for good and then
 * calls `unmark`. Marking and unmarking need every shard: a down shard fails the call so the saga step retries it.
 */
export class UserErasures {
  constructor(
    private readonly shards: AcrossShards,
    private readonly maintenance: TenantMaintenanceSession,
  ) {}

  /**
   * Marks the user erased in every shard. Repeating it keeps the first instant.
   * @param user User to hide.
   * @param at Instant of the erase.
   * @returns The instant the mark holds.
   * @throws PersistenceError `ShardsUnavailable` if a shard could not be reached.
   */
  async mark(user: UserRef, at: Date): Promise<Date> {
    const outcome = await this.everyShard(async (manager) => {
      await manager
        .createQueryBuilder()
        .insert()
        .into(UserErasureEntity)
        .values({
          userId: user.userId,
          homeTenantId: user.homeTenantId,
          erasedAt: at,
        })
        .orIgnore()
        .execute();
      const row = await manager.findOneByOrFail(UserErasureEntity, {
        userId: user.userId,
      });
      return row.erasedAt;
    });
    return outcome.reduce(
      (earliest, erasedAt) => (erasedAt < earliest ? erasedAt : earliest),
      at,
    );
  }

  /**
   * Takes the mark away in every shard.
   * @param userId User to show again.
   * @returns Whether some shard had the mark.
   * @throws PersistenceError `ShardsUnavailable` if a shard could not be reached.
   */
  async unmark(userId: string): Promise<boolean> {
    const outcome = await this.everyShard(async (manager) => {
      const result = await manager.delete(UserErasureEntity, { userId });
      return (result.affected ?? 0) > 0;
    });
    return outcome.some((removed) => removed);
  }

  /**
   * The users among `userIds` that are marked, read in the shard of `manager`.
   * @param manager Manager of the current read or transaction.
   * @param userIds Users to check.
   * @returns The marked ones.
   */
  async erasedAmong(
    manager: EntityManager,
    userIds: readonly string[],
  ): Promise<ReadonlySet<string>> {
    const unique = [...new Set(userIds.filter((id) => id !== ''))];
    if (unique.length === 0) {
      return new Set();
    }
    const rows = await manager.findBy(UserErasureEntity, {
      userId: In(unique),
    });
    return new Set(rows.map((row) => row.userId));
  }

  /**
   * The users marked before `cutoff` in any shard, for the purge job.
   * @param cutoff Instant the mark must predate.
   * @returns Each user once, with its home tenant.
   */
  async dueBefore(cutoff: Date): Promise<readonly UserRef[]> {
    const outcome = await this.shards.run((connection) =>
      connection.dataSource.manager.findBy(UserErasureEntity, {
        erasedAt: LessThan(cutoff),
      }),
    );
    const users = new Map<string, UserRef>();
    for (const row of outcome.results.flatMap((result) => result.value)) {
      users.set(row.userId, {
        userId: row.userId,
        homeTenantId: row.homeTenantId,
      });
    }
    return [...users.values()];
  }

  private async everyShard<T>(
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<T[]> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(connection.dataSource.manager, fn),
    );
    TenantMaintenanceSession.requireAllShards(outcome);
    return outcome.results.map((result) => result.value);
  }
}
