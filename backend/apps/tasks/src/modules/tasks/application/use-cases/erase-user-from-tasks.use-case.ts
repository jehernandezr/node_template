import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import { Clock } from '@platform/kernel';
import { UserErasures } from '@platform/persistence';

/**
 * Hides a user as author or editor of the tasks: from now on the tasks show the erased author, and
 * `PurgeErasedAuthorsUseCase` anonymizes the rows once the grace period ends. `RestoreUserInTasksUseCase` undoes it
 * before that. Repeating it keeps the first instant.
 */
@Injectable()
export class EraseUserFromTasksUseCase {
  constructor(
    private readonly erasures: UserErasures,
    private readonly clock: Clock,
  ) {}

  /**
   * Marks the user erased in every shard.
   * @param user User to erase.
   * @returns Since when the user is hidden.
   */
  execute(user: UserRef): Promise<Date> {
    return this.erasures.mark(user, this.clock.now());
  }
}
