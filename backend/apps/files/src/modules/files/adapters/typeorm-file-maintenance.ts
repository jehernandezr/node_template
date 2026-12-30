import { Injectable } from '@nestjs/common';
import { FileStatus } from '@contracts/files';
import type { UserRef } from '@contracts/platform';
import {
  AcrossShards,
  EntityQueries,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { LessThan, MoreThan } from 'typeorm';
import type { AbandonedUpload } from '../domain/abandoned-upload.ts';
import { FileRecord } from '../domain/file-record.ts';
import { FileMaintenance } from '../ports/file-maintenance.ts';
import { FileRecordEntity } from './entities/file-record.entity.ts';
import { FileRecordMapper } from './file-record.mapper.ts';

/**
 * Walks the shards in maintenance transactions. The pending records are deleted in one statement that returns what it
 * deleted, so a record completed meanwhile is never counted. The rows a moved tenant left behind are skipped, and a
 * down shard is retried on the next run. The bytes of a tenant are the largest total any shard holds for it, so the
 * copy a tenant move leaves on both shards until its clean-up is not counted twice.
 */
@Injectable()
export class TypeOrmFileMaintenance extends FileMaintenance {
  constructor(private readonly maintenance: TenantMaintenanceSession) {
    super();
  }

  override async expireAbandoned(
    before: Date,
  ): Promise<readonly AbandonedUpload[]> {
    const outcome = await this.maintenance.everyShard(async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .delete()
        .from(FileRecordEntity)
        .where({
          tenantId: TenantWriteFence.unfencedTenant(),
          status: FileStatus.PendingUpload,
          createdAt: LessThan(before),
        })
        .returning(['id', 'tenantId', 'multipartUploadId'])
        .execute();
      const rows = result.raw as readonly {
        id: string;
        tenant_id: string;
        multipart_upload_id: string | null;
      }[];
      return rows.map((row): AbandonedUpload => ({
        key: FileRecord.storageKeyOf(row.tenant_id, row.id),
        ...(row.multipart_upload_id === null
          ? {}
          : { multipartUploadId: row.multipart_upload_id }),
      }));
    });
    return outcome.results.flatMap((shard) => shard.value);
  }

  override async retainedUntil(
    before: Date,
    limit: number,
  ): Promise<readonly { tenantId: string; fileId: string }[]> {
    const outcome = await this.maintenance.everyShard((manager) =>
      manager.find(FileRecordEntity, {
        select: { id: true, tenantId: true },
        where: {
          deleteAfter: LessThan(before),
          tenantId: TenantWriteFence.unfencedTenant(),
        },
        order: { deleteAfter: 'ASC' },
        take: limit,
      }),
    );
    return outcome.results
      .flatMap((shard) => shard.value)
      .map((row) => ({ tenantId: row.tenantId, fileId: row.id }));
  }

  override async scanning(
    limit: number,
  ): Promise<readonly { tenantId: string; fileId: string }[]> {
    const outcome = await this.maintenance.everyShard((manager) =>
      manager.find(FileRecordEntity, {
        select: { id: true, tenantId: true },
        where: {
          status: FileStatus.Scanning,
          tenantId: TenantWriteFence.unfencedTenant(),
        },
        order: { createdAt: 'ASC' },
        take: limit,
      }),
    );
    return outcome.results
      .flatMap((shard) => shard.value)
      .map((row) => ({ tenantId: row.tenantId, fileId: row.id }));
  }

  override async readyBytesByTenant(): Promise<ReadonlyMap<string, number>> {
    const outcome = await this.maintenance.everyShard((manager) =>
      EntityQueries.aggregate(manager, FileRecordEntity, {
        where: { status: FileStatus.Ready },
        groupBy: ['tenantId'],
        sum: { bytes: 'size' },
      }),
    );
    const totals = new Map<string, number>();
    for (const row of outcome.results.flatMap((shard) => shard.value)) {
      const tenantId = String(row['tenantId']);
      totals.set(
        tenantId,
        Math.max(totals.get(tenantId) ?? 0, Number(row['bytes'])),
      );
    }
    return totals;
  }

  override async replaceUploader(
    userId: string,
    replacement: UserRef,
  ): Promise<number> {
    const outcome = await this.maintenance.everyShard(async (manager) => {
      const created = await manager
        .createQueryBuilder()
        .update(FileRecordEntity)
        .set({
          createdBy: replacement.userId,
          createdByHomeTenantId: replacement.homeTenantId,
        })
        .where({
          createdBy: userId,
          tenantId: TenantWriteFence.unfencedTenant(),
        })
        .execute();
      await manager
        .createQueryBuilder()
        .update(FileRecordEntity)
        .set({ updatedBy: replacement.userId })
        .where({
          updatedBy: userId,
          tenantId: TenantWriteFence.unfencedTenant(),
        })
        .execute();
      return created.affected ?? 0;
    });
    return AcrossShards.total(outcome);
  }

  override async lockedOf(
    tenantId: string,
    at: Date,
  ): Promise<readonly FileRecord[]> {
    const outcome = await this.maintenance.everyShard((manager) =>
      manager.find(FileRecordEntity, {
        where: { tenantId, lockedUntil: MoreThan(at) },
      }),
    );
    const rows = new Map(
      outcome.results
        .flatMap((shard) => shard.value)
        .map((row) => [row.id, row] as const),
    );
    return [...rows.values()].map((row) => FileRecordMapper.toDomain(row));
  }
}
