import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import {
  OptimisticLockError,
  RepositoryKit,
  TenantIsolatedRepository,
  UserErasures,
} from '@platform/persistence';
import { In, IsNull, type EntityManager } from 'typeorm';
import type { TaskChangesRequest } from '../../domain/task-changes-request.js';
import type { TaskPageRequest } from '../../domain/task-page-request.js';
import { TaskRepository } from '../../domain/ports/task.repository.js';
import type { Task } from '../../domain/task.js';
import { TaskEntity } from './entities/task.entity.js';
import { TaskMapper } from './task.mapper.js';

/** `TaskRepository` over `tasks` in the tenant's shard. */
@Injectable()
export class TypeOrmTaskRepository
  extends TenantIsolatedRepository
  implements TaskRepository
{
  constructor(
    kit: RepositoryKit,
    private readonly erasures: UserErasures,
  ) {
    super(kit);
  }

  async find(taskId: string): Promise<Task | undefined> {
    const tenantId = this.tenantId();
    const [task] = await this.readPrimary(async (manager) =>
      this.tasksOf(
        manager,
        await manager.findBy(TaskEntity, { id: taskId, tenantId }),
      ),
    );
    return task;
  }

  async findMany(taskIds: readonly string[]): Promise<readonly Task[]> {
    const tenantId = this.tenantId();
    const tasks = await this.read(async (manager) =>
      this.tasksOf(
        manager,
        await manager.findBy(TaskEntity, { id: In([...taskIds]), tenantId }),
      ),
    );
    const byId = new Map(tasks.map((task) => [task.id, task]));
    return taskIds
      .map((id) => byId.get(id))
      .filter((task): task is Task => task !== undefined);
  }

  async insert(task: Task): Promise<Task> {
    const tenantId = this.tenantId();
    const row = TaskMapper.toRow(task, tenantId, task.snapshot().createdBy);
    return this.write(async (manager) => {
      await manager.insert(TaskEntity, row);
      return this.reload(manager, row.id, tenantId);
    });
  }

  async update(task: Task, actor: UserRef): Promise<Task> {
    const tenantId = this.tenantId();
    const row = TaskMapper.toRow(task, tenantId, actor);
    return this.write(async (manager) => {
      await this.kit.writer.update(manager, TaskEntity, row, { tenantId });
      return this.reload(manager, row.id, tenantId);
    });
  }

  async remove(task: Task, actor: UserRef): Promise<Task> {
    const tenantId = this.tenantId();
    const state = task.snapshot();
    return this.write(async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .update(TaskEntity)
        .set({ deletedAt: state.deletedAt, updatedBy: actor.userId })
        .where({
          id: state.id,
          tenantId,
          version: state.version,
          deletedAt: IsNull(),
        })
        .execute();
      if (!result.affected) {
        throw new OptimisticLockError('tasks', state.version ?? 0);
      }
      return this.reload(manager, state.id, tenantId, true);
    });
  }

  async page(request: TaskPageRequest): Promise<readonly Task[]> {
    const tenantId = this.tenantId();
    const tasks = await this.read(async (manager) => {
      const query = manager
        .createQueryBuilder(TaskEntity, 'task')
        .where('task.tenantId = :tenantId', { tenantId })
        .orderBy('task.id', 'DESC')
        .take(request.limit);
      if (request.status !== undefined) {
        query.andWhere('task.status = :status', { status: request.status });
      }
      if (request.afterId !== undefined) {
        query.andWhere('task.id < :afterId', { afterId: request.afterId });
      }
      return this.tasksOf(manager, await query.getMany());
    });
    return tasks;
  }

  async changes(request: TaskChangesRequest): Promise<readonly Task[]> {
    const tenantId = this.tenantId();
    const tasks = await this.read(async (manager) => {
      const query = manager
        .createQueryBuilder(TaskEntity, 'task')
        .withDeleted()
        .where('task.tenantId = :tenantId', { tenantId })
        .orderBy('task.updatedAt', 'ASC')
        .addOrderBy('task.id', 'ASC')
        .take(request.limit);
      if (request.updatedAfter !== undefined) {
        query.andWhere('task.updatedAt > :updatedAfter', {
          updatedAfter: request.updatedAfter,
        });
      }
      if (request.after !== undefined) {
        query.andWhere(
          '(task.updatedAt, task.id) > (:afterUpdatedAt, :afterId)',
          {
            afterUpdatedAt: request.after.updatedAt,
            afterId: request.after.id,
          },
        );
      }
      return this.tasksOf(manager, await query.getMany());
    });
    return tasks;
  }

  private async reload(
    manager: EntityManager,
    id: string,
    tenantId: string,
    withDeleted = false,
  ): Promise<Task> {
    const row = await manager.findOneOrFail(TaskEntity, {
      where: { id, tenantId },
      withDeleted,
    });
    const [task] = await this.tasksOf(manager, [row]);
    return task ?? TaskMapper.toDomain(row);
  }

  /** Builds the tasks of `rows`, with the author hidden where it is marked erased in this shard. */
  private async tasksOf(
    manager: EntityManager,
    rows: readonly TaskEntity[],
  ): Promise<Task[]> {
    const erased = await this.erasures.erasedAmong(
      manager,
      rows.map((row) => row.createdBy ?? ''),
    );
    return rows.map((row) =>
      TaskMapper.toDomain(row, erased.has(row.createdBy ?? '')),
    );
  }
}
