import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { ReportsJob } from '../../../shared/enums/reports-job.enum.ts';
import { PurgeErasedRequestersUseCase } from '../application/purge-erased-requesters.use-case.ts';

/** Daily replacement of the requesters erased more than `REPORTS_ERASURE_GRACE_DAYS` ago. */
@Injectable()
export class PurgeErasedRequestersJob extends ScheduledJob {
  readonly name = ReportsJob.PurgeErasedRequesters;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Day,
  };
  override readonly exclusive = true;

  constructor(private readonly purge: PurgeErasedRequestersUseCase) {
    super();
  }

  /** Runs one purge pass. */
  override async run(): Promise<void> {
    await this.purge.execute();
  }
}
