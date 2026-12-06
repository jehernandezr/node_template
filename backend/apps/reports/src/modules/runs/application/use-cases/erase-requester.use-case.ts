import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import { Clock } from '@platform/kernel';
import { UserErasures } from '@platform/persistence';

/**
 * Hides a user as requester of the runs: from now on the runs show the erased requester, and
 * `PurgeErasedRequestersUseCase` replaces it in the rows once the grace period ends. `RestoreRequesterUseCase` undoes
 * it before that. Repeating it keeps the first instant.
 */
@Injectable()
export class EraseRequesterUseCase {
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
