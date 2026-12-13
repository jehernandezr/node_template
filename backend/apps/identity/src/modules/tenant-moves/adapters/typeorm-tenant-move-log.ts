import { Injectable } from '@nestjs/common';
import {
  CatalogDataSource,
  CatalogRepository,
  EntityQueries,
} from '@platform/persistence';
import { LessThan } from 'typeorm';
import type { TenantMove } from '../domain/tenant-move.ts';
import { TenantMoveLog } from '../ports/tenant-move-log.ts';
import { TenantMoveStatus } from '../domain/tenant-move-status.enum.ts';
import { TenantMoveEntity } from './entities/tenant-move.entity.ts';

/** `TenantMoveLog` over `tenant_moves` in the catalog. Each stage change only advances from the previous one. */
@Injectable()
export class TypeOrmTenantMoveLog
  extends CatalogRepository
  implements TenantMoveLog
{
  constructor(catalog: CatalogDataSource) {
    super(catalog);
  }

  /**
   * The unique index of moves in progress decides between two simultaneous launches.
   */
  async start(move: TenantMove): Promise<boolean> {
    return this.write((manager) =>
      EntityQueries.insertIfAbsent(manager, TenantMoveEntity, {
        moveId: move.moveId,
        tenantId: move.tenantId,
        targetGroup: move.targetGroup,
        targetRegion: move.targetRegion,
        sagaId: move.sagaId,
        status: move.status,
        startedAt: move.startedAt,
        requestedBy: move.requestedBy ?? null,
        reason: move.reason ?? null,
      }),
    );
  }

  async runningFor(tenantId: string): Promise<TenantMove | null> {
    const row = await this.read((manager) =>
      manager.findOneBy(TenantMoveEntity, {
        tenantId,
        status: TenantMoveStatus.Running,
      }),
    );
    return row === null ? null : TypeOrmTenantMoveLog.moveOf(row);
  }

  async markSwitched(moveId: string, at: Date): Promise<void> {
    await this.write((manager) =>
      manager.update(
        TenantMoveEntity,
        { moveId, status: TenantMoveStatus.Running },
        { status: TenantMoveStatus.Switched, switchedAt: at },
      ),
    );
  }

  async markAborted(moveId: string): Promise<void> {
    await this.write((manager) =>
      manager.update(
        TenantMoveEntity,
        { moveId, status: TenantMoveStatus.Running },
        { status: TenantMoveStatus.Aborted },
      ),
    );
  }

  async markCleanedUp(moveId: string): Promise<void> {
    await this.write((manager) =>
      manager.update(
        TenantMoveEntity,
        { moveId, status: TenantMoveStatus.Switched },
        { status: TenantMoveStatus.CleanedUp },
      ),
    );
  }

  async markCleanupAttempted(moveId: string, at: Date): Promise<void> {
    await this.write((manager) =>
      manager.update(
        TenantMoveEntity,
        { moveId, status: TenantMoveStatus.Switched },
        { cleanupAttemptedAt: at },
      ),
    );
  }

  async switchedBefore(
    before: Date,
    limit: number,
  ): Promise<readonly TenantMove[]> {
    const rows = await this.read((manager) =>
      manager.find(TenantMoveEntity, {
        where: {
          status: TenantMoveStatus.Switched,
          switchedAt: LessThan(before),
        },
        order: {
          cleanupAttemptedAt: { direction: 'ASC', nulls: 'FIRST' },
          switchedAt: 'ASC',
        },
        take: limit,
      }),
    );
    return rows.map((row) => TypeOrmTenantMoveLog.moveOf(row));
  }

  private static moveOf(row: TenantMoveEntity): TenantMove {
    return {
      moveId: row.moveId,
      tenantId: row.tenantId,
      targetGroup: row.targetGroup,
      targetRegion: row.targetRegion,
      sagaId: row.sagaId,
      status: row.status as TenantMoveStatus,
      startedAt: row.startedAt,
      ...(row.requestedBy === null ? {} : { requestedBy: row.requestedBy }),
      ...(row.reason === null ? {} : { reason: row.reason }),
      ...(row.switchedAt === null ? {} : { switchedAt: row.switchedAt }),
      ...(row.cleanupAttemptedAt === null
        ? {}
        : { cleanupAttemptedAt: row.cleanupAttemptedAt }),
    };
  }
}
