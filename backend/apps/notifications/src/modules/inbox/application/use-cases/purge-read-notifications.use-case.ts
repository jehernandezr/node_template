import { Injectable } from '@nestjs/common';
import { Clock, DurationMs } from '@platform/kernel';
import { NotificationsSettings } from '../../../../notifications.settings.js';
import { InboxMaintenance } from '../../domain/ports/inbox-maintenance.js';

/** Deletes notifications read more than `NOTIFICATIONS_INBOX_RETENTION_DAYS` ago. */
@Injectable()
export class PurgeReadNotificationsUseCase {
  private readonly retentionMs: number;

  constructor(
    private readonly maintenance: InboxMaintenance,
    private readonly clock: Clock,
    settings: NotificationsSettings,
  ) {
    this.retentionMs =
      settings.values.NOTIFICATIONS_INBOX_RETENTION_DAYS * DurationMs.Day;
  }

  /**
   * Purges the notifications whose reading is older than the retention.
   * @returns How many notifications were purged.
   */
  execute(): Promise<number> {
    return this.maintenance.purgeReadBefore(
      new Date(this.clock.now().getTime() - this.retentionMs),
    );
  }
}
