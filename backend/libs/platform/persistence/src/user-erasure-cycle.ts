import type { UserRef } from '@contracts/platform';
import type { Clock } from '@platform/kernel';
import type { LoggerPort } from '@platform/observability';
import type { UserErasures } from './user-erasures.ts';

/** What a restore returns to the caller: whether the user was still hidden. */
export interface UserRestoreReceipt {
  readonly userId: string;
  readonly restored: boolean;
}

/** What an erase returns to the caller: since when the user is hidden. */
export interface UserErasureReceipt {
  readonly userId: string;
  /** ISO instant of the first erase; repeating it keeps this one. */
  readonly erasedAt: string;
}

/**
 * The soft erase every service that keeps a user's data runs over `UserErasures`: the erase RPC marks the user, its
 * compensation unmarks it, and the service's purge job deletes or anonymizes the data of each user marked longer ago
 * than the grace period and then unmarks it. The service only says how one user is purged.
 */
export class UserErasureCycle {
  constructor(
    private readonly erasures: UserErasures,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Marks the user erased in every shard. Repeating it keeps the first instant.
   * @param user User to erase.
   * @returns Since when the user is erased.
   */
  async erase(user: UserRef): Promise<UserErasureReceipt> {
    const erasedAt = await this.erasures.mark(user, this.clock.now());
    return { userId: user.userId, erasedAt: erasedAt.toISOString() };
  }

  /**
   * Takes the erase mark away in every shard: the compensation of `erase`. Repeating it changes nothing.
   * @param userId User to restore.
   * @returns Whether the user was still erased.
   */
  async restore(userId: string): Promise<UserRestoreReceipt> {
    return { userId, restored: await this.erasures.unmark(userId) };
  }

  /**
   * Purges each user marked before `now - graceMs`, one by one, and unmarks it. A user whose purge fails keeps its
   * mark and is retried on the next run; the others go on.
   * @param graceMs How long an erased user can still be restored.
   * @param purgeOne Deletes or anonymizes the data of one user.
   * @returns How many users were purged.
   */
  async purge(
    graceMs: number,
    purgeOne: (user: UserRef) => Promise<unknown>,
  ): Promise<number> {
    const due = await this.erasures.dueBefore(
      new Date(this.clock.now().getTime() - graceMs),
    );
    let purged = 0;
    for (const user of due) {
      try {
        await purgeOne(user);
        await this.erasures.unmark(user.userId);
        purged += 1;
      } catch (error) {
        this.logger.warn('The purge of an erased user failed; retried later', {
          userId: user.userId,
          error,
        });
      }
    }
    return purged;
  }
}
