import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { FilesJob } from '../../../shared/enums/files-job.enum.ts';
import { ExpireAbandonedUploadsUseCase } from '../application/expire-abandoned-uploads.use-case.ts';

/** Deletes the abandoned upload intents once an hour, on one replica at a time. */
@Injectable()
export class ExpireAbandonedUploadsJob extends ScheduledJob {
  readonly name = FilesJob.ExpireAbandonedUploads;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Hour,
  };
  override readonly exclusive = true;

  constructor(private readonly expire: ExpireAbandonedUploadsUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.expire.execute();
  }
}
