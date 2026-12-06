import { Injectable } from '@nestjs/common';
import { Clock, DurationMs } from '@platform/kernel';
import { UserErasures } from '@platform/persistence';
import { TasksDefaults } from '../../../../shared/constants/tasks-defaults.constants.js';
import { TasksSettings } from '../../../../tasks.settings.js';
import { TaskMaintenance } from '../../domain/ports/task-maintenance.js';

/**
 * Erases for good the authors whose grace period ended: replaces them with the erased author in every task of every
 * shard and then takes their mark away. A user restored before the cutoff has no mark and is skipped.
 */
@Injectable()
export class PurgeErasedAuthorsUseCase {
  private readonly graceMs: number;

  constructor(
    private readonly erasures: UserErasures,
    private readonly maintenance: TaskMaintenance,
    private readonly clock: Clock,
    settings: TasksSettings,
  ) {
    this.graceMs = settings.values.TASKS_ERASURE_GRACE_DAYS * DurationMs.Day;
  }

  /**
   * Anonymizes each user marked before the cutoff, one by one.
   * @returns How many users were purged.
   */
  async execute(): Promise<number> {
    const due = await this.erasures.dueBefore(
      new Date(this.clock.now().getTime() - this.graceMs),
    );
    for (const user of due) {
      await this.maintenance.replaceAuthor(
        user.userId,
        TasksDefaults.erasedAuthor,
      );
      await this.erasures.unmark(user.userId);
    }
    return due.length;
  }
}
