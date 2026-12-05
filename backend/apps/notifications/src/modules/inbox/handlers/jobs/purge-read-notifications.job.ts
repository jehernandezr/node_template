import { Injectable } from '@nestjs/common';
import {
  Clock,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
  DurationMs,
} from '@platform/kernel';
import { NotificationsSettings } from '../../../../notifications.settings.js';
import { NotificationsJob } from '../../../../shared/enums/notifications-job.enum.js';
import { InboxMaintenance } from '../../domain/ports/inbox-maintenance.js';

/** Deletes notifications read more than `NOTIFICATIONS_INBOX_RETENTION_DAYS` ago. */
@Injectable()
export class PurgeReadNotificationsJob extends ScheduledJob {
  readonly name = NotificationsJob.PurgeRead;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Day,
  };
  override readonly exclusive = true;
  private readonly retentionMs: number;

  constructor(
    private readonly maintenance: InboxMaintenance,
    private readonly clock: Clock,
    settings: NotificationsSettings,
  ) {
    super();
    this.retentionMs =
      settings.values.NOTIFICATIONS_INBOX_RETENTION_DAYS * DurationMs.Day;
  }

  override async run(): Promise<void> {
    await this.maintenance.purgeReadBefore(
      new Date(this.clock.now().getTime() - this.retentionMs),
    );
  }
}
