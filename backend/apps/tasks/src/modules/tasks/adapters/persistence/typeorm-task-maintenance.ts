import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import type { ErasedTaskAuthorship } from '@contracts/tasks';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
  type AcrossShardsResult,
} from '@platform/persistence';
import type { EntityManager } from 'typeorm';
import { TaskMaintenance } from '../../domain/ports/task-maintenance.js';
import { TaskEntity } from './entities/task.entity.js';

/**
 * Maintenance of `tasks` in all shards, each in a maintenance transaction: these
 * operations touch all tenants of the shard, except those already moved to another one. A down shard is
 * retried on the next run.
 */
@Injectable()
export class TypeOrmTaskMaintenance extends TaskMaintenance {
  constructor(
    private readonly shards: AcrossShards,
    private readonly maintenance: TenantMaintenanceSession,
  ) {
    super();
  }

  override async purgeDeletedBefore(cutoff: Date): Promise<number> {
    const outcome = await this.inEveryShard(async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .delete()
        .from(TaskEntity)
        .where('"deleted_at" < :cutoff', { cutoff })
        .andWhere(TenantWriteFence.unfenced('"tasks"."tenant_id"'))
        .execute();
      return result.affected ?? 0;
    });
    return TypeOrmTaskMaintenance.total(outcome);
  }

  /** Per shard, reads the tasks the user authored or last edited and replaces the user in them, in one transaction. */
  override async replaceAuthor(
    userId: string,
    replacement: UserRef,
  ): Promise<ErasedTaskAuthorship[]> {
    const outcome = await this.inEveryShard(async (manager) => {
      const rows = await manager
        .createQueryBuilder(TaskEntity, 'task')
        .select([
          'task.id',
          'task.tenantId',
          'task.createdBy',
          'task.updatedBy',
        ])
        .where('(task.createdBy = :userId OR task.updatedBy = :userId)', {
          userId,
        })
        .andWhere(TenantWriteFence.unfenced('"task"."tenant_id"'))
        .getMany();
      if (rows.length === 0) {
        return [];
      }
      await manager
        .createQueryBuilder()
        .update(TaskEntity)
        .set({
          createdByHomeTenantId: () =>
            `CASE WHEN "created_by" = :userId THEN CAST(:homeTenantId AS uuid) ELSE "created_by_home_tenant_id" END`,
          createdBy: () =>
            `CASE WHEN "created_by" = :userId THEN :replacement ELSE "created_by" END`,
          updatedBy: () =>
            `CASE WHEN "updated_by" = :userId THEN :replacement ELSE "updated_by" END`,
        })
        .whereInIds(rows.map((row) => row.id))
        .setParameters({
          userId,
          replacement: replacement.userId,
          homeTenantId: replacement.homeTenantId,
        })
        .execute();
      return rows;
    });
    TenantMaintenanceSession.requireEveryShard(outcome);
    return TypeOrmTaskMaintenance.byTenant(
      outcome.results.flatMap((result) => result.value),
      userId,
    );
  }

  /** Per shard, puts the user back in the reported tasks whose author or editor is still the replacement. */
  override async restoreAuthor(
    user: UserRef,
    replacement: UserRef,
    erased: readonly ErasedTaskAuthorship[],
  ): Promise<number> {
    const created = erased.flatMap((entry) => entry.createdTaskIds);
    const updated = erased.flatMap((entry) => entry.updatedTaskIds);
    if (created.length === 0 && updated.length === 0) {
      return 0;
    }
    const outcome = await this.inEveryShard(async (manager) => {
      const restore = async (
        ids: readonly string[],
        column: 'createdBy' | 'updatedBy',
      ): Promise<number> => {
        if (ids.length === 0) {
          return 0;
        }
        const result = await manager
          .createQueryBuilder()
          .update(TaskEntity)
          .set(
            column === 'createdBy'
              ? {
                  createdBy: user.userId,
                  createdByHomeTenantId: user.homeTenantId,
                }
              : { updatedBy: user.userId },
          )
          .whereInIds([...ids])
          .andWhere(
            column === 'createdBy'
              ? '"created_by" = :replacement'
              : '"updated_by" = :replacement',
            { replacement: replacement.userId },
          )
          .andWhere(TenantWriteFence.unfenced('"tasks"."tenant_id"'))
          .execute();
        return result.affected ?? 0;
      };
      return (
        (await restore(created, 'createdBy')) +
        (await restore(updated, 'updatedBy'))
      );
    });
    TenantMaintenanceSession.requireEveryShard(outcome);
    return outcome.results.reduce((total, result) => total + result.value, 0);
  }

  private inEveryShard<T>(
    fn: (manager: EntityManager) => Promise<T>,
  ): Promise<AcrossShardsResult<T>> {
    return this.shards.run((connection) =>
      this.maintenance.run(connection.dataSource.manager, fn),
    );
  }

  /** Groups the changed rows by tenant, split into the tasks the user authored and the ones it last edited. */
  private static byTenant(
    rows: readonly Pick<
      TaskEntity,
      'id' | 'tenantId' | 'createdBy' | 'updatedBy'
    >[],
    userId: string,
  ): ErasedTaskAuthorship[] {
    const tenants = new Map<string, ErasedTaskAuthorship>();
    for (const row of rows) {
      const entry = tenants.get(row.tenantId) ?? {
        tenantId: row.tenantId,
        createdTaskIds: [],
        updatedTaskIds: [],
      };
      if (row.createdBy === userId) {
        entry.createdTaskIds.push(row.id);
      }
      if (row.updatedBy === userId) {
        entry.updatedTaskIds.push(row.id);
      }
      tenants.set(row.tenantId, entry);
    }
    return [...tenants.values()];
  }

  private static total(outcome: AcrossShardsResult<number>): number {
    return outcome.results.reduce((total, result) => total + result.value, 0);
  }
}
