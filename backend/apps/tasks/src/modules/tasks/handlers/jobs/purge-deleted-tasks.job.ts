import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { TasksJob } from '../../../../shared/enums/tasks-job.enum.js';
import { PurgeDeletedTasksUseCase } from '../../application/use-cases/purge-deleted-tasks.use-case.js';

/** Runs the purge of deleted tasks once a day, on one replica at a time. */
@Injectable()
export class PurgeDeletedTasksJob extends ScheduledJob {
  readonly name = TasksJob.PurgeDeleted;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Day,
  };
  override readonly exclusive = true;

  constructor(private readonly purge: PurgeDeletedTasksUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.purge.execute();
  }
}
