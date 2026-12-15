import { Injectable } from '@nestjs/common';
import { DurationMs } from '@platform/kernel';
import { UserErasureCycle } from '@platform/persistence';
import { NotificationsSettings } from '../../../notifications.settings.ts';
import { DispatchFacade } from '../../dispatch/index.ts';
import { InboxFacade } from '../../inbox/index.ts';
import { PreferencesFacade } from '../../preferences/index.ts';

/**
 * Deletes for good the notification data of the users whose grace period ended: their deliveries, inbox and
 * preferences, and then their mark. A user restored before the cutoff has no mark and is skipped.
 */
@Injectable()
export class PurgeErasedUsersUseCase {
  private readonly graceMs: number;

  constructor(
    private readonly erasures: UserErasureCycle,
    private readonly dispatch: DispatchFacade,
    private readonly inbox: InboxFacade,
    private readonly preferences: PreferencesFacade,
    settings: NotificationsSettings,
  ) {
    this.graceMs =
      settings.values.NOTIFICATIONS_ERASURE_GRACE_DAYS * DurationMs.Day;
  }

  /**
   * Deletes the data of each user marked before the cutoff, one by one.
   * @returns How many users were purged.
   */
  execute(): Promise<number> {
    return this.erasures.purge(this.graceMs, async (user) => {
      await this.dispatch.eraseUser(user);
      await this.inbox.erase(user);
      await this.preferences.erase(user);
    });
  }
}
