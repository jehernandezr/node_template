import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import { TaskUpdatedEvent, type Task as TaskView } from '@contracts/tasks';
import { Clock, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { TaskRepository } from '../../domain/ports/task.repository.js';
import { TaskSearch } from '../../domain/ports/task-search.js';
import { TasksError } from '../../domain/tasks.error.js';
import type { UpdateTaskCommand } from './update-task.command.js';
import { TaskEvents } from '../task-events.js';
import { TaskViews } from '../task-views.js';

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
    private readonly shard: ShardScopes,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Applies the requested changes to a task and publishes `TaskUpdated` when a field changed.
   * @param command Tenant, actor, task id, expected version and changes.
   * @returns The task after the change.
   * @throws TasksError `TASKS.TASK.NOT_FOUND` or `TASKS.TASK.VERSION_CONFLICT`.
   */
  execute(command: UpdateTaskCommand): Promise<TaskView> {
    return this.shard.inTenantShard(command.tenantId, () =>
      this.transactions.runInTransaction(async () => {
        const task = await this.tasks.find(command.taskId);
        if (task === undefined) {
          throw TasksError.notFound();
        }
        const change = task.change(
          command.changes,
          command.expectedVersion,
          this.clock.now(),
        );
        if (change === undefined) {
          return TaskViews.of(task);
        }
        const saved = await this.tasks.update(task, command.actor);
        await this.search.index(saved);
        await this.bus.publish(
          TaskUpdatedEvent,
          TaskEvents.updated(command.tenantId, saved, change, command.actor),
          { tenantId: command.tenantId, groupId: saved.id },
        );
        return TaskViews.of(saved);
      }),
    );
  }
}
