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
   * Internal call that hides a user as author of the tasks until the purge anonymizes it.
   * Repeating it keeps the first instant.
   * @param input User to erase.
   * @returns Since when the user is hidden.
   */
  @InternalHandler(EraseTasksUserDataCall)
  async eraseUserData(
    input: EraseTasksUserInput,
  ): Promise<HandlerResult<EraseTasksUserResult>> {
    const erasedAt = await this.eraseUser.execute(input.user);
    return {
      outcome: CallOutcome.success({
        userId: input.user.userId,
        erasedAt: erasedAt.toISOString(),
      }),
    };
  }

  /**
   * Internal call that shows the user again before the purge: the compensation of `eraseUserData` in the account
   * deletion saga.
   * @param input User to restore.
   * @returns Whether the user was still hidden.
   */
  @InternalHandler(RestoreTasksUserDataCall)
  async restoreUserData(
    input: RestoreTasksUserInput,
  ): Promise<HandlerResult<RestoreTasksUserResult>> {
    const restored = await this.restoreUser.execute(input.user.userId);
    return {
      outcome: CallOutcome.success({ userId: input.user.userId, restored }),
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
