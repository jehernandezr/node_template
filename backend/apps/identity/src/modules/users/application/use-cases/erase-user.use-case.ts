import { Injectable } from '@nestjs/common';
import type { EraseUserResult } from '@contracts/identity';
import { Clock } from '@platform/kernel';
import { UserErasures } from '@platform/persistence';
import { SessionsFacade } from '../../../sessions/index.js';
import { UserReader } from '../user-reader.js';

/**
 * Last step of `DeleteAccount`: marks the user erased and revokes its sessions. The account is already suspended by the
 * first step, so it cannot sign in again; `PurgeErasedUsersUseCase` deletes its personal data once the grace period
 * ends, and `RestoreUserUseCase` undoes the erase before that. Repeating it keeps the first instant, and a user that
 * is no longer in the directory was purged already.
 */
@Injectable()
export class EraseUserUseCase {
  constructor(
    private readonly reader: UserReader,
    private readonly erasures: UserErasures,
    private readonly sessions: SessionsFacade,
    private readonly clock: Clock,
  ) {}

  /**
   * Erases the user until the purge.
   * @param userId User to erase.
   * @returns Since when the user is erased.
   */
  async execute(userId: string): Promise<EraseUserResult> {
    const now = this.clock.now();
    const ref = await this.reader.refOf(userId);
    if (ref === undefined) {
      return { userId, erasedAt: now.toISOString() };
    }
    const erasedAt = await this.erasures.mark(ref, now);
    await this.sessions.forget(ref);
    return { userId, erasedAt: erasedAt.toISOString() };
  }
}
