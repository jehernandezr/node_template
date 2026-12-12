import { Injectable } from '@nestjs/common';
import {
  EraseTasksUserDataRpc,
  ListTaskChangesRpc,
  RestoreTasksUserDataRpc,
  type EraseTasksUserInput,
  type EraseTasksUserResult,
  type ListTaskChangesInput,
  type RestoreTasksUserInput,
  type RestoreTasksUserResult,
  type TaskChangePage,
} from '@contracts/tasks';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import { EraseUserFromTasksUseCase } from '../application/erase-user-from-tasks.use-case.ts';
import { ListTaskChangesUseCase } from '../application/list-task-changes.use-case.ts';
import { RestoreUserInTasksUseCase } from '../application/restore-user-in-tasks.use-case.ts';

/** Internal RPCs of tasks: erasing and restoring a user for the account deletion saga and the change feed for reports. */
@Injectable()
export class TasksInternalHandler {
  constructor(
    private readonly eraseUser: EraseUserFromTasksUseCase,
    private readonly restoreUser: RestoreUserInTasksUseCase,
    private readonly changes: ListTaskChangesUseCase,
  ) {}

  /**
   * Internal RPC that hides a user as author of the tasks until the purge anonymizes it.
   * Repeating it keeps the first instant.
   * @param input User to erase.
   * @returns Since when the user is hidden.
   */
  @InternalHandler(EraseTasksUserDataRpc)
  async eraseUserData(
    input: EraseTasksUserInput,
  ): Promise<HandlerResult<EraseTasksUserResult>> {
    const erasedAt = await this.eraseUser.execute(input.user);
    return {
      outcome: RpcOutcome.success({
        userId: input.user.userId,
        erasedAt: erasedAt.toISOString(),
      }),
    };
  }

  /**
   * Internal RPC that shows the user again before the purge: the compensation of `eraseUserData` in the account
   * deletion saga.
   * @param input User to restore.
   * @returns Whether the user was still hidden.
   */
  @InternalHandler(RestoreTasksUserDataRpc)
  async restoreUserData(
    input: RestoreTasksUserInput,
  ): Promise<HandlerResult<RestoreTasksUserResult>> {
    const restored = await this.restoreUser.execute(input.user.userId);
    return {
      outcome: RpcOutcome.success({ userId: input.user.userId, restored }),
    };
  }

  /**
   * Internal RPC that lists task changes after a cursor, for the reports projection.
   * @param input Tenant, cursor and page size.
   * @returns One page of task changes.
   */
  @InternalHandler(ListTaskChangesRpc)
  async listChanges(
    input: ListTaskChangesInput,
  ): Promise<HandlerResult<TaskChangePage>> {
    return {
      outcome: RpcOutcome.success(await this.changes.execute(input)),
    };
  }
}
