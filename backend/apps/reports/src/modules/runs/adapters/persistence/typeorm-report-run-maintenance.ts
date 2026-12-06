import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import { ReportRunStatus, type ErasedReportRuns } from '@contracts/reports';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { In, type EntityManager } from 'typeorm';
import {
  ReportRunMaintenance,
  type StalledRun,
  type TenantRun,
} from '../../domain/ports/report-run-maintenance.js';
import { ReportRunEntity } from './entities/report-run.entity.js';

/**
 * Maintenance of `report_runs` in all shards, each in a maintenance transaction, without the rows of
 * tenants that have already moved to another shard.
 */
@Injectable()
export class TypeOrmReportRunMaintenance extends ReportRunMaintenance {
  constructor(
    private readonly shards: AcrossShards,
    private readonly maintenance: TenantMaintenanceSession,
  ) {
    super();
  }

  override async expireBefore(now: Date): Promise<readonly TenantRun[]> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(connection.dataSource.manager, async (manager) => {
        const expired = await manager
          .createQueryBuilder(ReportRunEntity, 'run')
          .select(['run.id', 'run.tenantId'])
          .where('run.status = :status', { status: ReportRunStatus.Ready })
          .andWhere('run.expiresAt < :now', { now })
          .andWhere(TenantWriteFence.unfenced('run.tenant_id'))
          .getMany();
        if (expired.length > 0) {
          await manager.update(
            ReportRunEntity,
            { id: In(expired.map((row) => row.id)) },
            { status: ReportRunStatus.Expired, resultBytes: null },
          );
        }
        return expired.map((row) => ({
          tenantId: row.tenantId,
          runId: row.id,
        }));
      }),
    );
    return outcome.results.flatMap((result) => result.value);
  }

  override async pendingDiscards(): Promise<readonly TenantRun[]> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(connection.dataSource.manager, async (manager) => {
        const held = await manager
          .createQueryBuilder(ReportRunEntity, 'run')
          .select(['run.id', 'run.tenantId'])
          .where('run.status = :status', { status: ReportRunStatus.Expired })
          .andWhere('run.result IS NOT NULL')
          .andWhere(TenantWriteFence.unfenced('run.tenant_id'))
          .getMany();
        return held.map((row) => ({ tenantId: row.tenantId, runId: row.id }));
      }),
    );
    return outcome.results.flatMap((result) => result.value);
  }

  override async stalledBefore(cutoff: Date): Promise<readonly StalledRun[]> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(connection.dataSource.manager, async (manager) => {
        const stalled = await manager
          .createQueryBuilder(ReportRunEntity, 'run')
          .select(['run.id', 'run.tenantId', 'run.version'])
          .where('run.status IN (:...statuses)', {
            statuses: [ReportRunStatus.Queued, ReportRunStatus.Running],
          })
          .andWhere('run.updatedAt < :cutoff', { cutoff })
          .andWhere(TenantWriteFence.unfenced('run.tenant_id'))
          .getMany();
        return stalled.map((row) => ({
          tenantId: row.tenantId,
          runId: row.id,
          version: row.version ?? 0,
        }));
      }),
    );
    return outcome.results.flatMap((result) => result.value);
  }

  override async replaceRequester(
    userId: string,
    replacement: UserRef,
  ): Promise<ErasedReportRuns[]> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(
        connection.dataSource.manager,
        async (manager: EntityManager) => {
          const runs = await manager
            .createQueryBuilder(ReportRunEntity, 'run')
            .select(['run.id', 'run.tenantId'])
            .where('run.requestedBy = :userId', { userId })
            .andWhere(TenantWriteFence.unfenced('"run"."tenant_id"'))
            .getMany();
          if (runs.length > 0) {
            await manager
              .createQueryBuilder()
              .update(ReportRunEntity)
              .set({
                requestedBy: replacement.userId,
                requestedByHomeTenantId: replacement.homeTenantId,
              })
              .whereInIds(runs.map((run) => run.id))
              .execute();
          }
          return runs;
        },
      ),
    );
    TenantMaintenanceSession.requireEveryShard(outcome);
    const tenants = new Map<string, ErasedReportRuns>();
    for (const run of outcome.results.flatMap((result) => result.value)) {
      const entry = tenants.get(run.tenantId) ?? {
        tenantId: run.tenantId,
        runIds: [],
      };
      entry.runIds.push(run.id);
      tenants.set(run.tenantId, entry);
    }
    return [...tenants.values()];
  }

  override async restoreRequester(
    user: UserRef,
    replacement: UserRef,
    erased: readonly ErasedReportRuns[],
  ): Promise<number> {
    const runIds = erased.flatMap((entry) => entry.runIds);
    if (runIds.length === 0) {
      return 0;
    }
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(
        connection.dataSource.manager,
        async (manager: EntityManager) => {
          const result = await manager
            .createQueryBuilder()
            .update(ReportRunEntity)
            .set({
              requestedBy: user.userId,
              requestedByHomeTenantId: user.homeTenantId,
            })
            .whereInIds(runIds)
            .andWhere('"requested_by" = :replacement', {
              replacement: replacement.userId,
            })
            .andWhere(TenantWriteFence.unfenced('"report_runs"."tenant_id"'))
            .execute();
          return result.affected ?? 0;
        },
      ),
    );
    TenantMaintenanceSession.requireEveryShard(outcome);
    return outcome.results.reduce((total, result) => total + result.value, 0);
  }
}
