import type { UserRef } from '@contracts/platform';
import {
  AcrossShards,
  EntityManagerProvider,
  ManagerIntent,
  ShardTargets,
  TenantMaintenanceSession,
  UserErasures,
} from '@platform/persistence';
import { In, LessThan, type EntityManager } from 'typeorm';
import { UserErasureEntity } from '../entities/user-erasure.entity.ts';

/**
 * `UserErasures` over the `user_erasures` table of every shard. Marking and unmarking run in a maintenance session on
 * each shard and need all of them: a down shard fails the call so the saga step retries it.
 */
export class TypeOrmUserErasures extends UserErasures {
  constructor(
    private readonly shards: AcrossShards,
    private readonly maintenance: TenantMaintenanceSession,
    private readonly managers: EntityManagerProvider,
  ) {
    super();
  }

  override async isErased(user: UserRef): Promise<boolean> {
    return this.managers.run(
      { target: ShardTargets.user(user), intent: ManagerIntent.Read },
      async (manager) =>
        (await manager.countBy(UserErasureEntity, { userId: user.userId })) > 0,
    );
  }

  override async mark(user: UserRef, at: Date): Promise<Date> {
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

  override async unmark(userId: string): Promise<boolean> {
    const outcome = await this.everyShard(async (manager) => {
      const result = await manager.delete(UserErasureEntity, { userId });
      return (result.affected ?? 0) > 0;
    });
    return outcome.some((removed) => removed);
  }

  override async erasedAmong(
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

  override async dueBefore(cutoff: Date): Promise<readonly UserRef[]> {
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
