import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { AgreementsJob } from '../../../shared/enums/agreements-job.enum.ts';
import { PurgeExpiredCodesUseCase } from '../application/purge-expired-codes.use-case.ts';

/** Deletes the expired acceptance codes once an hour, on one replica at a time. */
@Injectable()
export class PurgeExpiredCodesJob extends ScheduledJob {
  readonly name = AgreementsJob.PurgeExpiredCodes;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Hour,
  };
  override readonly exclusive = true;

  constructor(private readonly purge: PurgeExpiredCodesUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.purge.execute();
  }
}
