import { Injectable } from '@nestjs/common';
import { TaskCreatedEvent, type Task as TaskView } from '@contracts/tasks';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { TaskRepository } from '../ports/task.repository.ts';
import { TaskSearch } from '../ports/task-search.ts';
import { Task } from '../domain/task.ts';
import { TaskEvents } from './task-events.ts';
import { TaskViews } from './task-views.ts';
import type { UserRef } from '@contracts/platform';

/** Creation of a task in a tenant by a user. */
export interface CreateTaskInput {
  readonly tenantId: string;
  readonly actor: UserRef;
  readonly title: string;
  readonly description?: string;
}

/** Creates an open task, indexes it and publishes `tasks.task.created.v1`, all in one transaction. */
@Injectable()
export class CreateTaskUseCase {
  constructor(
    private readonly tasks: TaskRepository,
    private readonly search: TaskSearch,
    private readonly bus: MessageBus,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Creates a task in the actor's tenant, indexes it and publishes `TaskCreated`.
   * @param input Tenant, author and task fields.
   * @returns The created task.
   */
  execute(input: CreateTaskInput): Promise<TaskView> {
    return this.transactions.runInTransaction(async () => {
      const task = await this.tasks.insert(
        Task.create({
          id: this.ids.next().toString(),
          title: input.title,
          description: input.description ?? '',
          createdBy: input.actor,
          now: this.clock.now(),
        }),
      );
      await this.search.index(task);
      await this.bus.publish(
        TaskCreatedEvent,
        TaskEvents.created(input.tenantId, task),
        { tenantId: input.tenantId, groupId: task.id },
      );
      return TaskViews.of(task);
    });
  }
}
