import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobContext,
  type JobSchedule,
} from '@platform/kernel';
import { FilesJob } from '../../../shared/enums/files-job.enum.ts';
import { DeleteRetainedFilesUseCase } from '../application/delete-retained-files.use-case.ts';

/** Deletes the files whose retention ended once an hour, on one replica at a time. */
@Injectable()
export class DeleteRetainedFilesJob extends ScheduledJob {
  readonly name = FilesJob.DeleteRetainedFiles;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Hour,
  };
  override readonly exclusive = true;

  constructor(private readonly deletion: DeleteRetainedFilesUseCase) {
    super();
  }

  override async run(context: JobContext): Promise<void> {
    await this.deletion.execute(context);
  }
}
