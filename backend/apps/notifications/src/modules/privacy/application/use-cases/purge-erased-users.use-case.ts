import { Injectable } from '@nestjs/common';
import { Clock, DurationMs } from '@platform/kernel';
import { UserErasures } from '@platform/persistence';
import { NotificationsSettings } from '../../../../notifications.settings.js';
import { DispatchFacade } from '../../../dispatch/index.js';
import { InboxFacade } from '../../../inbox/index.js';
import { PreferencesFacade } from '../../../preferences/index.js';

/**
 * Deletes for good the notification data of the users whose grace period ended: their deliveries, inbox and
 * preferences, and then their mark. A user restored before the cutoff has no mark and is skipped.
 */
@Injectable()
export class PurgeErasedUsersUseCase {
  private readonly graceMs: number;

  constructor(
    private readonly erasures: UserErasures,
    private readonly dispatch: DispatchFacade,
    private readonly inbox: InboxFacade,
    private readonly preferences: PreferencesFacade,
    private readonly clock: Clock,
    settings: NotificationsSettings,
  ) {
    this.graceMs =
      settings.values.NOTIFICATIONS_ERASURE_GRACE_DAYS * DurationMs.Day;
  }

  /**
   * Deletes the data of each user marked before the cutoff, one by one.
   * @returns How many users were purged.
   */
  async execute(): Promise<number> {
    const due = await this.erasures.dueBefore(
      new Date(this.clock.now().getTime() - this.graceMs),
    );
    for (const user of due) {
      await this.dispatch.eraseUser(user);
      await this.inbox.erase(user);
      await this.preferences.erase(user);
      await this.erasures.unmark(user.userId);
    }
    return due.length;
  }
}
