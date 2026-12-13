import { Injectable } from '@nestjs/common';
import type { TaskStatus } from '@contracts/tasks';
import { IdGenerator } from '@platform/kernel';
import {
  EntityQueries,
  RepositoryKit,
  TenantIsolatedRepository,
} from '@platform/persistence';
import type {
  ActivityPoint,
  StatusCount,
} from '../domain/projection-points.ts';
import type { BucketedRange, ReportRange } from '../domain/report-range.ts';
import {
  TaskProjection,
  type TaskProjectionChange,
} from '../ports/task-projection.ts';
import { ProjectedTaskEntity } from './entities/projected-task.entity.ts';

/**
 * `TaskProjection` over `proj_tasks`. Each column is decided by the version: the status and the completion date
 * are set by the newest change, and the creation and deletion dates are kept once known.
 */
@Injectable()
export class TypeOrmTaskProjection
  extends TenantIsolatedRepository
  implements TaskProjection
{
  constructor(
    kit: RepositoryKit,
    private readonly ids: IdGenerator,
  ) {
    super(kit);
  }

  async apply(change: TaskProjectionChange): Promise<void> {
    const tenantId = this.tenantId();
    await this.write((manager) =>
      EntityQueries.upsert(
        manager,
        ProjectedTaskEntity,
        {
          id: this.ids.next().toString(),
          tenantId,
          taskId: change.taskId,
          status: change.status,
          taskCreatedAt: change.createdAt ?? null,
          doneAt: change.done ? (change.doneAt ?? null) : null,
          removedAt: change.removedAt ?? null,
          sourceVersion: change.version,
        },
        {
          conflict: ['tenantId', 'taskId'],
          advanced: change.done
            ? { by: 'sourceVersion', overwrite: ['status'], fill: ['doneAt'] }
            : { by: 'sourceVersion', overwrite: ['status', 'doneAt'] },
          keepFirst: ['taskCreatedAt', 'removedAt'],
          greatest: ['sourceVersion'],
        },
      ),
    );
  }

  async statusCounts(range: ReportRange): Promise<readonly StatusCount[]> {
    const tenantId = this.tenantId();
    const rows = await this.read((manager) =>
      EntityQueries.aggregate(manager, ProjectedTaskEntity, {
        where: { tenantId, removedAt: null },
        during: { property: 'taskCreatedAt', from: range.from, to: range.to },
        groupBy: ['status'],
        count: { count: {} },
      }),
    );
    return rows.map((row) => ({
      status: row['status'] as TaskStatus,
      count: Number(row['count']),
    }));
  }

  async activity(range: BucketedRange): Promise<readonly ActivityPoint[]> {
    const tenantId = this.tenantId();
    const countBy = (property: 'taskCreatedAt' | 'doneAt') =>
      this.read((manager) =>
        EntityQueries.aggregate(manager, ProjectedTaskEntity, {
          where: { tenantId },
          during: { property, from: range.from, to: range.to },
          period: { property, granularity: range.granularity },
          count: { count: {} },
        }),
      );
    const points = new Map<string, ActivityPoint>();
    const add = (
      rows: readonly Record<string, unknown>[],
      field: 'created' | 'completed',
    ): void => {
      for (const row of rows) {
        const period = String(row['period']);
        const point = points.get(period) ?? {
          period,
          created: 0,
          completed: 0,
        };
        points.set(period, { ...point, [field]: Number(row['count']) });
      }
    };
    add(await countBy('taskCreatedAt'), 'created');
    add(await countBy('doneAt'), 'completed');
    return [...points.values()].sort((a, b) =>
      a.period.localeCompare(b.period),
    );
  }
}
