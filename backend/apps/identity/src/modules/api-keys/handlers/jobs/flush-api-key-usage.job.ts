import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { IdentityJob } from '../../../../shared/enums/identity-job.enum.js';
import { FlushApiKeyUsageUseCase } from '../../application/use-cases/flush-api-key-usage.use-case.js';

/** Runs the flush of the API key usage buffer every minute, on one replica at a time. */
@Injectable()
export class FlushApiKeyUsageJob extends ScheduledJob {
  private static readonly EVERY_MS = 60_000;

  readonly name = IdentityJob.FlushApiKeyUsage;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: FlushApiKeyUsageJob.EVERY_MS,
  };
  override readonly exclusive = true;

  constructor(private readonly flush: FlushApiKeyUsageUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.flush.execute();
  }
}
