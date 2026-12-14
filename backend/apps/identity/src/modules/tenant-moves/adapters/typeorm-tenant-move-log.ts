import { Injectable } from '@nestjs/common';
import { CatalogDataSource, EntityQueries } from '@platform/persistence';
import { LessThan } from 'typeorm';
import type { TenantMove } from '../domain/tenant-move.ts';
import { TenantMoveLog } from '../ports/tenant-move-log.ts';
import { TenantMoveStatus } from '../domain/tenant-move-status.enum.ts';
import { TenantMoveEntity } from './entities/tenant-move.entity.ts';

/** `TenantMoveLog` over `tenant_moves` in the catalog. Each stage change only advances from the previous one. */
@Injectable()
export class TypeOrmTenantMoveLog extends TenantMoveLog {
  constructor(private readonly catalog: CatalogDataSource) {
    super();
  }

  /**
   * The unique index of moves in progress decides between two simultaneous launches.
   */
  override async start(move: TenantMove): Promise<boolean> {
    return this.catalog.write((manager) =>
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

  override async runningFor(tenantId: string): Promise<TenantMove | null> {
    const row = await this.catalog.read((manager) =>
      manager.findOneBy(TenantMoveEntity, {
        tenantId,
        status: TenantMoveStatus.Running,
      }),
    );
    return row === null ? null : TypeOrmTenantMoveLog.moveOf(row);
  }

  override async markSwitched(moveId: string, at: Date): Promise<void> {
    await this.catalog.write((manager) =>
      manager.update(
        TenantMoveEntity,
        { moveId, status: TenantMoveStatus.Running },
        { status: TenantMoveStatus.Switched, switchedAt: at },
      ),
    );
  }

  override async markAborted(moveId: string): Promise<void> {
    await this.catalog.write((manager) =>
      manager.update(
        TenantMoveEntity,
        { moveId, status: TenantMoveStatus.Running },
        { status: TenantMoveStatus.Aborted },
      ),
    );
  }

  override async markCleanedUp(moveId: string): Promise<void> {
    await this.catalog.write((manager) =>
      manager.update(
        TenantMoveEntity,
        { moveId, status: TenantMoveStatus.Switched },
        { status: TenantMoveStatus.CleanedUp },
      ),
    );
  }

  override async markCleanupAttempted(moveId: string, at: Date): Promise<void> {
    await this.catalog.write((manager) =>
      manager.update(
        TenantMoveEntity,
        { moveId, status: TenantMoveStatus.Switched },
        { cleanupAttemptedAt: at },
      ),
    );
  }

  override async switchedBefore(
    before: Date,
    limit: number,
  ): Promise<readonly TenantMove[]> {
    const rows = await this.catalog.read((manager) =>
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
