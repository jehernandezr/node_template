import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobContext,
  type JobSchedule,
} from '@platform/kernel';
import { NotificationsJob } from '../../../../shared/enums/notifications-job.enum.js';
import { RetryDeliveriesUseCase } from '../../application/use-cases/retry-deliveries.use-case.js';

/** Runs the retry of due deliveries every minute, on one replica at a time. */
@Injectable()
export class RetryDeliveriesJob extends ScheduledJob {
  private static readonly EVERY_MS = 60_000;

  readonly name = NotificationsJob.RetryDeliveries;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: RetryDeliveriesJob.EVERY_MS,
  };
  override readonly exclusive = true;

  constructor(private readonly retry: RetryDeliveriesUseCase) {
    super();
  }

  override async run(context?: JobContext): Promise<void> {
    await this.retry.execute(context);
  }
}
