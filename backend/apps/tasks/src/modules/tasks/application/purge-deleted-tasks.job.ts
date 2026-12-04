import { Injectable } from '@nestjs/common';
import {
  Clock,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
  DurationMs,
} from '@platform/kernel';
import { TasksSettings } from '../../../config/tasks-settings.js';
import { TasksJob } from '../../../shared/enums/tasks-job.enum.js';
import { TaskMaintenance } from '../domain/task-maintenance.js';

/** Permanently removes the tasks deleted more than `TASKS_DELETED_RETENTION_DAYS` ago. */
@Injectable()
export class PurgeDeletedTasksJob extends ScheduledJob {
  readonly name = TasksJob.PurgeDeleted;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Day,
  };
  override readonly exclusive = true;
  private readonly retentionMs: number;

  constructor(
    private readonly maintenance: TaskMaintenance,
    private readonly clock: Clock,
    settings: TasksSettings,
  ) {
    super();
    this.retentionMs =
      settings.values.TASKS_DELETED_RETENTION_DAYS * DurationMs.Day;
  }

  override async run(): Promise<void> {
    await this.maintenance.purgeDeletedBefore(
      new Date(this.clock.now().getTime() - this.retentionMs),
    );
  }
}
