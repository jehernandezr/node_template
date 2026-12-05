import { Injectable } from '@nestjs/common';
import { Clock, DurationMs } from '@platform/kernel';
import { TasksSettings } from '../../../../tasks.settings.js';
import { TaskMaintenance } from '../../domain/ports/task-maintenance.js';

/** Permanently removes the tasks deleted more than `TASKS_DELETED_RETENTION_DAYS` ago. */
@Injectable()
export class PurgeDeletedTasksUseCase {
  private readonly retentionMs: number;

  constructor(
    private readonly maintenance: TaskMaintenance,
    private readonly clock: Clock,
    settings: TasksSettings,
  ) {
    this.retentionMs =
      settings.values.TASKS_DELETED_RETENTION_DAYS * DurationMs.Day;
  }

  /**
   * Purges the tasks whose deletion is older than the retention.
   * @returns How many tasks were purged.
   */
  execute(): Promise<number> {
    return this.maintenance.purgeDeletedBefore(
      new Date(this.clock.now().getTime() - this.retentionMs),
    );
  }
}
