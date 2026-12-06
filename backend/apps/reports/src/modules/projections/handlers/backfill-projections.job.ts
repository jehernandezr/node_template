import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobContext,
  type JobSchedule,
} from '@platform/kernel';
import { ReportsJob } from '../../../shared/enums/reports-job.enum.ts';
import { BackfillProjectionsUseCase } from '../application/backfill-projections.use-case.ts';

/** Runs the projection backfill every ten minutes, on one replica at a time. */
@Injectable()
export class BackfillProjectionsJob extends ScheduledJob {
  readonly name = ReportsJob.BackfillProjections;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: 10 * 60_000,
  };
  override readonly exclusive = true;

  constructor(private readonly backfill: BackfillProjectionsUseCase) {
    super();
  }

  override async run(context?: JobContext): Promise<void> {
    await this.backfill.execute(context);
  }
}
