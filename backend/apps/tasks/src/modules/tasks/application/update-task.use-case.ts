import { Injectable } from '@nestjs/common';
import { TaskUpdatedEvent, type Task as TaskView } from '@contracts/tasks';
import { Clock, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { TaskRepository } from '../ports/task.repository.ts';
import { TaskSearch } from '../ports/task-search.ts';
import { TasksError } from '../domain/tasks.error.ts';
import { TaskEvents } from './task-events.ts';
import { TaskViews } from './task-views.ts';
import type { UserRef } from '@contracts/platform';
import type { TaskChanges } from '../domain/task-changes.ts';

/** Change to a task, with the version the client read if it wants to avoid overwriting another change. */
export interface UpdateTaskInput {
  readonly tenantId: string;
  readonly actor: UserRef;
  readonly taskId: string;
  readonly changes: TaskChanges;
  readonly expectedVersion?: number;
}

/**
 * Changes a task. A request that changes no value returns the task as is, with no new version or
 * event, so a client retry is harmless.
 */
@Injectable()
export class UpdateTaskUseCase {
  constructor(
    private readonly tasks: TaskRepository,
    private readonly search: TaskSearch,
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Applies the requested changes to a task and publishes `TaskUpdated` when a field changed.
   * @param input Tenant, actor, task id, expected version and changes.
   * @returns The task after the change.
   * @throws TasksError `TASKS.TASK.NOT_FOUND` or `TASKS.TASK.VERSION_CONFLICT`.
   */
  execute(input: UpdateTaskInput): Promise<TaskView> {
    return this.transactions.runInTransaction(async () => {
      const task = await this.tasks.find(input.taskId);
      if (task === null) {
        throw TasksError.notFound();
      }
      const change = task.change(
        input.changes,
        input.expectedVersion,
        this.clock.now(),
      );
      if (change === null) {
        return TaskViews.of(task);
      }
      const saved = await this.tasks.update(task, input.actor);
      await this.search.index(saved);
      await this.bus.publish(
        TaskUpdatedEvent,
        TaskEvents.updated(input.tenantId, saved, change, input.actor),
        { tenantId: input.tenantId, groupId: saved.id },
      );
      return TaskViews.of(saved);
    });
  }
}
