import { Injectable } from '@nestjs/common';
import { UserErasures } from '@platform/persistence';

/** Undoes `EraseUserNotificationsUseCase` before the purge: the user is notified again. */
@Injectable()
export class RestoreUserNotificationsUseCase {
  constructor(private readonly erasures: UserErasures) {}

  /**
   * Takes the erase mark away in every shard. Repeating it changes nothing.
   * @param userId User to restore.
   * @returns Whether the user was still erased.
   */
  execute(userId: string): Promise<boolean> {
    return this.erasures.unmark(userId);
  }
}
