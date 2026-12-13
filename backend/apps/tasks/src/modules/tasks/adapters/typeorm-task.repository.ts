import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import {
  OptimisticLockError,
  RepositoryKit,
  TenantIsolatedRepository,
  UserErasures,
} from '@platform/persistence';
import {
  And,
  Equal,
  In,
  IsNull,
  LessThan,
  MoreThan,
  type EntityManager,
  type FindOperator,
  type FindOptionsWhere,
} from 'typeorm';
import type { TaskChangesRequest } from '../domain/task-changes-request.ts';
import type { TaskPageRequest } from '../domain/task-page-request.ts';
import { TaskRepository } from '../ports/task.repository.ts';
import type { Task } from '../domain/task.ts';
import { TaskEntity } from './entities/task.entity.ts';
import { TaskMapper } from './task.mapper.ts';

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

  async find(taskId: string): Promise<Task | null> {
    const tenantId = this.tenantId();
    const [task] = await this.readPrimary(async (manager) =>
      this.tasksOf(
        manager,
        await manager.findBy(TaskEntity, { id: taskId, tenantId }),
      ),
    );
    return task ?? null;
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
      const rows = await manager.find(TaskEntity, {
        where: {
          tenantId,
          ...(request.status === undefined ? {} : { status: request.status }),
          ...(request.afterId === null
            ? {}
            : { id: LessThan(request.afterId) }),
        },
        order: { id: 'DESC' },
        take: request.limit,
      });
      return this.tasksOf(manager, rows);
    });
    return tasks;
  }

  async changes(request: TaskChangesRequest): Promise<readonly Task[]> {
    const tenantId = this.tenantId();
    const tasks = await this.read(async (manager) => {
      const rows = await manager.find(TaskEntity, {
        where: TypeOrmTaskRepository.changedSince(tenantId, request),
        order: { updatedAt: 'ASC', id: 'ASC' },
        take: request.limit,
        withDeleted: true,
      });
      return this.tasksOf(manager, rows);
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

  /** The tasks of the tenant after the cursor `(updatedAt, id)` and changed after `updatedAfter`, both optional. */
  private static changedSince(
    tenantId: string,
    request: TaskChangesRequest,
  ): FindOptionsWhere<TaskEntity> | FindOptionsWhere<TaskEntity>[] {
    const updatedAfter = request.updatedAfter;
    const updated = (operator: FindOperator<Date>): FindOperator<Date> =>
      updatedAfter === null ? operator : And(operator, MoreThan(updatedAfter));
    if (request.after === null) {
      return updatedAfter === null
        ? { tenantId }
        : { tenantId, updatedAt: MoreThan(updatedAfter) };
    }
    return [
      { tenantId, updatedAt: updated(MoreThan(request.after.updatedAt)) },
      {
        tenantId,
        updatedAt: updated(Equal(request.after.updatedAt)),
        id: MoreThan(request.after.id),
      },
    ];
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
