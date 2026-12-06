import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import { Clock } from '@platform/kernel';
import { UserErasures } from '@platform/persistence';

/**
 * Erases a user in notifications: from now on nothing is sent to it, and `PurgeErasedUsersUseCase` deletes its
 * notifications, preferences and deliveries once the grace period ends. `RestoreUserNotificationsUseCase` undoes it
 * before that. Repeating it keeps the first instant.
 */
@Injectable()
export class EraseUserNotificationsUseCase {
  constructor(
    private readonly erasures: UserErasures,
    private readonly clock: Clock,
  ) {}

  /**
   * Marks the user erased in every shard.
   * @param user User to erase.
   * @returns Since when the user is erased.
   */
  execute(user: UserRef): Promise<Date> {
    return this.erasures.mark(user, this.clock.now());
  }
}
