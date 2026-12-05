import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { NotificationsJob } from '../../../../shared/enums/notifications-job.enum.js';
import { PurgeReadNotificationsUseCase } from '../../application/use-cases/purge-read-notifications.use-case.js';

/** Runs the purge of read notifications once a day, on one replica at a time. */
@Injectable()
export class PurgeReadNotificationsJob extends ScheduledJob {
  readonly name = NotificationsJob.PurgeRead;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Day,
  };
  override readonly exclusive = true;

  constructor(private readonly purge: PurgeReadNotificationsUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.purge.execute();
  }
}
