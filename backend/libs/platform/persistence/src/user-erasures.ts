import type { UserRef } from '@contracts/platform';
import type { EntityManager } from 'typeorm';

/**
 * The users a service hides until its purge (soft erase). The mark lives in every shard of the service, so a read can
 * check it in its own shard. An erase marks, a restore unmarks, and the service's purge job erases the data for good
 * and then unmarks. `@platform/adapters-postgres` implements it over the `user_erasures` table.
 */
export abstract class UserErasures {
  /**
   * Marks the user erased in every shard. Repeating it keeps the first instant.
   * @param user User to hide.
   * @param at Instant of the erase.
   * @returns The instant the mark holds.
   * @throws PersistenceError `ShardsUnavailable` if a shard could not be reached.
   */
  abstract mark(user: UserRef, at: Date): Promise<Date>;

  /**
   * Takes the mark away in every shard.
   * @param userId User to show again.
   * @returns Whether some shard had the mark.
   * @throws PersistenceError `ShardsUnavailable` if a shard could not be reached.
   */
  abstract unmark(userId: string): Promise<boolean>;

  /**
   * Whether the user is marked, read in the shard of its home tenant.
   * @param user User to check.
   * @returns `true` while the user is hidden.
   */
  abstract isErased(user: UserRef): Promise<boolean>;

  /**
   * The users among `userIds` that are marked, read in the shard of `manager`.
   * @param manager Manager of the current read or transaction.
   * @param userIds Users to check.
   * @returns The marked ones.
   */
  abstract erasedAmong(
    manager: EntityManager,
    userIds: readonly string[],
  ): Promise<ReadonlySet<string>>;

  /**
   * The users marked before `cutoff` in any shard, for the purge job.
   * @param cutoff Instant the mark must predate.
   * @returns Each user once, with its home tenant.
   */
  abstract dueBefore(cutoff: Date): Promise<readonly UserRef[]>;
}
