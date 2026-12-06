import { Injectable } from '@nestjs/common';
import { UserErasures } from '@platform/persistence';

/** Undoes `EraseUserFromTasksUseCase` before the purge: the tasks show the real author again. */
@Injectable()
export class RestoreUserInTasksUseCase {
  constructor(private readonly erasures: UserErasures) {}

  /**
   * Takes the erase mark away in every shard. Repeating it changes nothing.
   * @param userId User to show again.
   * @returns Whether the user was still hidden.
   */
  execute(userId: string): Promise<boolean> {
    return this.erasures.unmark(userId);
  }
}
