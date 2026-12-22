import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { FilesJob } from '../../../shared/enums/files-job.enum.ts';
import { PurgeErasedUploadersUseCase } from '../application/purge-erased-uploaders.use-case.ts';

/** Daily anonymization of the uploaders erased more than `FILES_ERASURE_GRACE_DAYS` ago, on one replica at a time. */
@Injectable()
export class PurgeErasedUploadersJob extends ScheduledJob {
  readonly name = FilesJob.PurgeErasedUploaders;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Day,
  };
  override readonly exclusive = true;

  constructor(private readonly purge: PurgeErasedUploadersUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.purge.execute();
  }
}
