import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobContext,
  type JobSchedule,
} from '@platform/kernel';
import { BillingJob } from '../../../../shared/enums/billing-job.enum.js';
import { AdvanceDunningUseCase } from '../../application/use-cases/advance-dunning.use-case.js';

/** Runs the suspension of overdue subscriptions every hour, on one replica at a time. */
@Injectable()
export class AdvanceDunningJob extends ScheduledJob {
  readonly name = BillingJob.AdvanceDunning;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: 60 * 60_000,
  };
  override readonly exclusive = true;

  constructor(private readonly dunning: AdvanceDunningUseCase) {
    super();
  }

  override async run(context?: JobContext): Promise<void> {
    await this.dunning.execute(context);
  }
}
