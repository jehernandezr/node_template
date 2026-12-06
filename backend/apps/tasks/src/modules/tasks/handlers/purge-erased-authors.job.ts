import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { TasksJob } from '../../../shared/enums/tasks-job.enum.js';
import { PurgeErasedAuthorsUseCase } from '../application/use-cases/purge-erased-authors.use-case.js';

/** Daily anonymization of the authors erased more than `TASKS_ERASURE_GRACE_DAYS` ago. */
@Injectable()
export class PurgeErasedAuthorsJob extends ScheduledJob {
  readonly name = TasksJob.PurgeErasedAuthors;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Day,
  };
  override readonly exclusive = true;

  constructor(private readonly purge: PurgeErasedAuthorsUseCase) {
    super();
  }

  /** Runs one purge pass. */
  override async run(): Promise<void> {
    await this.purge.execute();
  }
}
