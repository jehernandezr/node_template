import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { IdentityJob } from '../../../shared/enums/identity-job.enum.ts';
import { EraseUnclaimedGuestsUseCase } from '../application/erase-unclaimed-guests.use-case.ts';

/** Erases the unclaimed guests past their business's retention once a day, on one replica at a time. */
@Injectable()
export class EraseUnclaimedGuestsJob extends ScheduledJob {
  private static readonly EVERY_MS = 24 * 60 * 60_000;

  readonly name = IdentityJob.EraseUnclaimedGuests;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: EraseUnclaimedGuestsJob.EVERY_MS,
  };
  override readonly exclusive = true;

  constructor(private readonly erase: EraseUnclaimedGuestsUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.erase.execute();
  }
}
