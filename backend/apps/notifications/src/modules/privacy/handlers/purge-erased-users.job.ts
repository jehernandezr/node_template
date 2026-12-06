import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { NotificationsJob } from '../../../shared/enums/notifications-job.enum.js';
import { PurgeErasedUsersUseCase } from '../application/use-cases/purge-erased-users.use-case.js';

/** Daily deletion of the notification data of the users erased more than `NOTIFICATIONS_ERASURE_GRACE_DAYS` ago. */
@Injectable()
export class PurgeErasedUsersJob extends ScheduledJob {
  readonly name = NotificationsJob.PurgeErasedUsers;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Day,
  };
  override readonly exclusive = true;

  constructor(private readonly purge: PurgeErasedUsersUseCase) {
    super();
  }

  /** Runs one purge pass. */
  override async run(): Promise<void> {
    await this.purge.execute();
  }
}
