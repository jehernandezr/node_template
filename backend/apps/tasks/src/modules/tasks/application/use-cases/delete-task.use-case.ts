import { Injectable } from '@nestjs/common';
import { TaskDeletedEvent } from '@contracts/tasks';
import { Clock, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { TaskRepository } from '../../domain/ports/task.repository.js';
import { TaskSearch } from '../../domain/ports/task-search.js';
import { TasksError } from '../../domain/tasks.error.js';
import type { DeleteTaskInput } from './delete-task.input.js';
import { TaskEvents } from '../task-events.js';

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
      if (task === undefined) {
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
