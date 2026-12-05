import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobContext,
  type JobSchedule,
} from '@platform/kernel';
import { ReportsJob } from '../../../../shared/enums/reports-job.enum.js';
import { ExpireRunsUseCase } from '../../application/use-cases/expire-runs.use-case.js';

/**
 * Runs the expiration of results and stalled runs on one replica at a time. It runs at a fixed minute of every hour in
 * UTC, not periodically from startup: with frequent deployments a one-day interval would never elapse.
 */
@Injectable()
export class ExpireRunsJob extends ScheduledJob {
  readonly name = ReportsJob.ExpireRuns;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Cron,
    expression: '20 * * * *',
  };
  override readonly exclusive = true;

  constructor(private readonly expireRuns: ExpireRunsUseCase) {
    super();
  }

  override async run(context?: JobContext): Promise<void> {
    await this.expireRuns.execute(context);
  }
}
