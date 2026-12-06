import { Injectable } from '@nestjs/common';
import {
  EraseTasksUserDataCall,
  ListTaskChangesCall,
  RestoreTasksUserDataCall,
  type EraseTasksUserInput,
  type EraseTasksUserResult,
  type ListTaskChangesInput,
  type RestoreTasksUserInput,
  type RestoreTasksUserResult,
  type TaskChangePage,
} from '@contracts/tasks';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import { EraseUserFromTasksUseCase } from '../application/use-cases/erase-user-from-tasks.use-case.js';
import { ListTaskChangesUseCase } from '../application/use-cases/list-task-changes.use-case.js';
import { RestoreUserInTasksUseCase } from '../application/use-cases/restore-user-in-tasks.use-case.js';

/** Internal calls of tasks: erasing and restoring a user for the account deletion saga and the change feed for reports. */
@Injectable()
export class TasksInternalHandler {
  constructor(
    private readonly eraseUser: EraseUserFromTasksUseCase,
    private readonly restoreUser: RestoreUserInTasksUseCase,
    private readonly changes: ListTaskChangesUseCase,
  ) {}

  /**
   * Internal call that removes a user from every task of the shard as author or editor.
   * Repeating it changes nothing: the user no longer appears in any task.
   * @param input User to erase.
   * @returns How many tasks changed, and their ids for the restore.
   */
  @InternalHandler(EraseTasksUserDataCall)
  async eraseUserData(
    input: EraseTasksUserInput,
  ): Promise<HandlerResult<EraseTasksUserResult>> {
    const erased = await this.eraseUser.execute(input.user.userId);
    const affectedRows = new Set(
      erased.flatMap((entry) => [
        ...entry.createdTaskIds,
        ...entry.updatedTaskIds,
      ]),
    ).size;
    return {
      outcome: CallOutcome.success({
        userId: input.user.userId,
        affectedRows,
        erased,
      }),
    };
  }

  /**
   * Internal call that undoes the erase: the compensation of `eraseUserData` in the account deletion saga.
   * @param input User to restore and the tasks the erase changed.
   * @returns How many tasks changed.
   */
  @InternalHandler(RestoreTasksUserDataCall)
  async restoreUserData(
    input: RestoreTasksUserInput,
  ): Promise<HandlerResult<RestoreTasksUserResult>> {
    const affectedRows = await this.restoreUser.execute(
      input.user,
      input.erased,
    );
    return {
      outcome: CallOutcome.success({ userId: input.user.userId, affectedRows }),
    };
  }

  /**
   * Internal call that lists task changes after a cursor, for the reports projection.
   * @param input Tenant, cursor and page size.
   * @returns One page of task changes.
   */
  @InternalHandler(ListTaskChangesCall)
  async listChanges(
    input: ListTaskChangesInput,
  ): Promise<HandlerResult<TaskChangePage>> {
    return {
      outcome: CallOutcome.success(await this.changes.execute(input)),
    };
  }
}
