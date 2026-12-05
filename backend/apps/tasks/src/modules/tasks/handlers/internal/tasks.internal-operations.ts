import { Injectable } from '@nestjs/common';
import {
  EraseTasksUserDataOperation,
  ListTaskChangesOperation,
  type EraseTasksUserInput,
  type EraseTasksUserResult,
  type ListTaskChangesInput,
  type TaskChangePage,
} from '@contracts/tasks';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import { EraseUserFromTasksUseCase } from '../../application/use-cases/erase-user-from-tasks.use-case.js';
import { ListTaskChangesQuery } from '../../application/queries/list-task-changes.query.js';

/** Internal operations of tasks: erasing a user for the account deletion saga and the change feed for reports. */
@Injectable()
export class TasksInternalOperations {
  constructor(
    private readonly eraseUser: EraseUserFromTasksUseCase,
    private readonly changes: ListTaskChangesQuery,
  ) {}

  /**
   * Internal operation that removes a user from every task of the shard as author or editor.
   * Repeating it changes nothing: the user no longer appears in any task.
   * @param input User to erase.
   * @returns How many tasks changed.
   */
  @InternalHandler(EraseTasksUserDataOperation)
  async eraseUserData(
    input: EraseTasksUserInput,
  ): Promise<HandlerResult<EraseTasksUserResult>> {
    const affectedRows = await this.eraseUser.execute(input.user.userId);
    return {
      outcome: CallOutcome.success({ userId: input.user.userId, affectedRows }),
    };
  }

  /**
   * Internal operation that lists task changes after a cursor, for the reports projection.
   * @param input Tenant, cursor and page size.
   * @returns One page of task changes.
   */
  @InternalHandler(ListTaskChangesOperation)
  async listChanges(
    input: ListTaskChangesInput,
  ): Promise<HandlerResult<TaskChangePage>> {
    return {
      outcome: CallOutcome.success(await this.changes.execute(input)),
    };
  }
}
