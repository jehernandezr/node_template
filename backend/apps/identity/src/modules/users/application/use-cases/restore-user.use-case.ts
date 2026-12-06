import { Injectable } from '@nestjs/common';
import { UserErasures } from '@platform/persistence';

/** Undoes `EraseUserUseCase` before the purge. The account stays suspended until the saga reactivates it. */
@Injectable()
export class RestoreUserUseCase {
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
