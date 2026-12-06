import { Injectable } from '@nestjs/common';
import { Clock, DurationMs } from '@platform/kernel';
import { LoggerPort } from '@platform/observability';
import { UserErasures } from '@platform/persistence';
import { IdentitySettings } from '../../../../identity.settings.js';
import { PurgeUserUseCase } from './purge-user.use-case.js';

/**
 * Deletes for good the users whose grace period ended, one by one, and then takes their mark away. A user restored
 * before the cutoff has no mark and is skipped; a user whose purge fails keeps its mark and is retried on the next run.
 */
@Injectable()
export class PurgeErasedUsersUseCase {
  private readonly graceMs: number;

  constructor(
    private readonly erasures: UserErasures,
    private readonly purgeUser: PurgeUserUseCase,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
    settings: IdentitySettings,
  ) {
    this.graceMs = settings.values.IDENTITY_ERASURE_GRACE_DAYS * DurationMs.Day;
  }

  /**
   * Purges each user marked before the cutoff.
   * @returns How many users were purged.
   */
  async execute(): Promise<number> {
    const due = await this.erasures.dueBefore(
      new Date(this.clock.now().getTime() - this.graceMs),
    );
    let purged = 0;
    for (const user of due) {
      try {
        await this.purgeUser.execute(user.userId);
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
