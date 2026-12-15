import { Injectable } from '@nestjs/common';
import { DurationMs } from '@platform/kernel';
import { UserErasureCycle } from '@platform/persistence';
import { IdentitySettings } from '../../../identity.settings.ts';
import { PurgeUserUseCase } from './purge-user.use-case.ts';

/**
 * Deletes for good the users whose grace period ended, one by one, and then takes their mark away. A user restored
 * before the cutoff has no mark and is skipped; a user whose purge fails keeps its mark and is retried on the next run.
 */
@Injectable()
export class PurgeErasedUsersUseCase {
  private readonly graceMs: number;

  constructor(
    private readonly erasures: UserErasureCycle,
    private readonly purgeUser: PurgeUserUseCase,
    settings: IdentitySettings,
  ) {
    this.graceMs = settings.values.IDENTITY_ERASURE_GRACE_DAYS * DurationMs.Day;
  }

  /**
   * Purges each user marked before the cutoff.
   * @returns How many users were purged.
   */
  execute(): Promise<number> {
    return this.erasures.purge(this.graceMs, (user) =>
      this.purgeUser.execute(user.userId),
    );
  }
}
