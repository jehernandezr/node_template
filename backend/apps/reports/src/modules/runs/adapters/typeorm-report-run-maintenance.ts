import { Injectable } from '@nestjs/common';
import type { UserRef } from '@contracts/platform';
import { ReportRunStatus } from '@contracts/reports';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { In, IsNull, LessThan, Not, type EntityManager } from 'typeorm';
import {
  ReportRunMaintenance,
  type StalledRun,
  type TenantRun,
} from '../ports/report-run-maintenance.ts';
import { ReportRunEntity } from './entities/report-run.entity.ts';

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
        const expired = await manager.find(ReportRunEntity, {
          select: { id: true, tenantId: true },
          where: {
            status: ReportRunStatus.Ready,
            expiresAt: LessThan(now),
            tenantId: TenantWriteFence.unfencedTenant(),
          },
        });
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
        const held = await manager.find(ReportRunEntity, {
          select: { id: true, tenantId: true },
          where: {
            status: ReportRunStatus.Expired,
            result: Not(IsNull()),
            tenantId: TenantWriteFence.unfencedTenant(),
          },
        });
        return held.map((row) => ({ tenantId: row.tenantId, runId: row.id }));
      }),
    );
    return outcome.results.flatMap((result) => result.value);
  }

  override async stalledBefore(cutoff: Date): Promise<readonly StalledRun[]> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(connection.dataSource.manager, async (manager) => {
        const stalled = await manager.find(ReportRunEntity, {
          select: { id: true, tenantId: true, version: true },
          where: {
            status: In([ReportRunStatus.Queued, ReportRunStatus.Running]),
            updatedAt: LessThan(cutoff),
            tenantId: TenantWriteFence.unfencedTenant(),
          },
        });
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
  ): Promise<number> {
    const outcome = await this.shards.run((connection) =>
      this.maintenance.run(
        connection.dataSource.manager,
        async (manager: EntityManager) => {
          const result = await manager.update(
            ReportRunEntity,
            {
              requestedBy: userId,
              tenantId: TenantWriteFence.unfencedTenant(),
            },
            {
              requestedBy: replacement.userId,
              requestedByHomeTenantId: replacement.homeTenantId,
            },
          );
          return result.affected ?? 0;
        },
      ),
    );
    TenantMaintenanceSession.requireEveryShard(outcome);
    return outcome.results.reduce((total, result) => total + result.value, 0);
  }
}
