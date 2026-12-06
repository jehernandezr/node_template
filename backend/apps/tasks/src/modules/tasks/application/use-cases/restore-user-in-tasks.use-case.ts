import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import type { ErasedTaskAuthorship } from '@contracts/tasks';
import { TasksDefaults } from '../../../../shared/constants/tasks-defaults.constants.js';
import { TaskMaintenance } from '../../domain/ports/task-maintenance.js';

/** Undoes `EraseUserFromTasksUseCase`: gives the user back the tasks where the erased author still stands in its place. */
@Injectable()
export class RestoreUserInTasksUseCase {
  constructor(private readonly maintenance: TaskMaintenance) {}

  /**
   * Puts the user back as author or last editor of the reported tasks. A task edited since the erase keeps its new editor,
   * and repeating it changes nothing.
   * @param user User to restore.
   * @param erased Tasks the erase changed.
   * @returns How many tasks changed.
   */
  execute(
    user: UserRef,
    erased: readonly ErasedTaskAuthorship[],
  ): Promise<number> {
    return this.maintenance.restoreAuthor(
      user,
      TasksDefaults.erasedAuthor,
      erased,
    );
  }
}
