import { Injectable } from '@nestjs/common';
import { UserErasures } from '@platform/persistence';

/** Undoes `EraseRequesterUseCase` before the purge: the runs show the real requester again. */
@Injectable()
export class RestoreRequesterUseCase {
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
