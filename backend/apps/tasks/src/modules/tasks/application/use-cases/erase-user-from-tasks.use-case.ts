import { Injectable } from '@nestjs/common';
import type { ErasedTaskAuthorship } from '@contracts/tasks';
import { TasksDefaults } from '../../../../shared/constants/tasks-defaults.constants.js';
import { TaskMaintenance } from '../../domain/ports/task-maintenance.js';

/** Removes a user as author or editor from every task of every shard, leaving the erased author in its place. */
@Injectable()
export class EraseUserFromTasksUseCase {
  constructor(private readonly maintenance: TaskMaintenance) {}

  /**
   * Replaces the user in every task. Repeating it changes nothing: the user no longer appears in any task.
   * @param userId User to erase.
   * @returns The tasks it changed, which `RestoreUserInTasksUseCase` needs to undo it.
   */
  execute(userId: string): Promise<ErasedTaskAuthorship[]> {
    return this.maintenance.replaceAuthor(userId, TasksDefaults.erasedAuthor);
  }
}
