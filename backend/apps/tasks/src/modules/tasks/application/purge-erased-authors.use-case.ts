import { Injectable } from '@nestjs/common';
import { DurationMs } from '@platform/kernel';
import { UserErasureCycle } from '@platform/persistence';
import { TasksDefaults } from '../../../shared/constants/tasks-defaults.constants.ts';
import { TasksSettings } from '../../../tasks.settings.ts';
import { TaskMaintenance } from '../ports/task-maintenance.ts';

/**
 * Erases for good the authors whose grace period ended: replaces them with the erased author in every task of every
 * shard and then takes their mark away. A user restored before the cutoff has no mark and is skipped.
 */
@Injectable()
export class PurgeErasedAuthorsUseCase {
  private readonly graceMs: number;

  constructor(
    private readonly erasures: UserErasureCycle,
    private readonly maintenance: TaskMaintenance,
    settings: TasksSettings,
  ) {
    this.graceMs = settings.values.TASKS_ERASURE_GRACE_DAYS * DurationMs.Day;
  }

  /**
   * Anonymizes each user marked before the cutoff, one by one.
   * @returns How many users were purged.
   */
  execute(): Promise<number> {
    return this.erasures.purge(this.graceMs, (user) =>
      this.maintenance.replaceAuthor(user.userId, TasksDefaults.erasedAuthor),
    );
  }
}
