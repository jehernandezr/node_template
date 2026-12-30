import { Injectable } from '@nestjs/common';
import { TaskDeletedEvent } from '@contracts/tasks';
import { Clock, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { TaskRepository } from '../ports/task.repository.ts';
import { TaskSearch } from '../ports/task-search.ts';
import { TasksError } from '../domain/tasks.error.ts';
import { TaskEvents } from './task-events.ts';
import type { UserRef } from '@contracts/platform';

/** Soft delete of a task. */
export interface DeleteTaskInput {
  readonly tenantId: string;
  readonly actor: UserRef;
  readonly taskId: string;
}

/** Soft delete: the task leaves the list and the search, and the job removes it later. */
@Injectable()
export class DeleteTaskUseCase {
  constructor(
    private readonly tasks: TaskRepository,
    private readonly search: TaskSearch,
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Soft deletes a task, removes it from the search index and publishes `TaskDeleted`.
   * @param input Tenant, actor and task id.
   * @throws TasksError `TASKS.TASK.NOT_FOUND` if it does not exist or was already deleted.
   */
  execute(input: DeleteTaskInput): Promise<void> {
    return this.transactions.runInTransaction(async () => {
      const task = await this.tasks.find(input.taskId);
      if (task === null) {
        throw TasksError.notFound();
      }
      task.delete(this.clock.now());
      const saved = await this.tasks.remove(task, input.actor);
      await this.search.remove(saved.id);
      await this.bus.publish(
        TaskDeletedEvent,
        TaskEvents.deleted(input.tenantId, saved, input.actor),
        { tenantId: input.tenantId, groupId: saved.id },
      );
    });
  }
}
