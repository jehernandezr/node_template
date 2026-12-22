import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { FilesJob } from '../../../shared/enums/files-job.enum.ts';
import { ReportStorageUsageUseCase } from '../application/report-storage-usage.use-case.ts';

/** Reports the storage of each tenant to billing once an hour, on one replica at a time. */
@Injectable()
export class ReportStorageUsageJob extends ScheduledJob {
  readonly name = FilesJob.ReportStorageUsage;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Hour,
  };
  override readonly exclusive = true;

  constructor(private readonly report: ReportStorageUsageUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.report.execute();
  }
}
