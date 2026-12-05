import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { IdentityJob } from '../../../../shared/enums/identity-job.enum.js';
import { PurgePasswordResetsUseCase } from '../../application/use-cases/purge-password-resets.use-case.js';

/** Runs the purge of expired password recoveries once a day, on one replica at a time. */
@Injectable()
export class PurgePasswordResetsJob extends ScheduledJob {
  private static readonly EVERY_MS = 24 * 60 * 60_000;

  readonly name = IdentityJob.PurgePasswordResets;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: PurgePasswordResetsJob.EVERY_MS,
  };
  override readonly exclusive = true;

  constructor(private readonly purge: PurgePasswordResetsUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.purge.execute();
  }
}
