import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { IdentityJob } from '../../../../shared/enums/identity-job.enum.js';
import { SweepReservedLookupsUseCase } from '../../application/use-cases/sweep-reserved-lookups.use-case.js';

/** Runs the sweep of orphan `identity_lookup` reservations every 15 minutes, on one replica at a time. */
@Injectable()
export class SweepReservedLookupsJob extends ScheduledJob {
  private static readonly EVERY_MS = 15 * 60_000;

  readonly name = IdentityJob.SweepReservedLookups;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: SweepReservedLookupsJob.EVERY_MS,
  };
  override readonly exclusive = true;

  constructor(private readonly sweep: SweepReservedLookupsUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.sweep.execute();
  }
}
