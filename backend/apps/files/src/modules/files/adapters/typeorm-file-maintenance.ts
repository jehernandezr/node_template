import { Injectable } from '@nestjs/common';
import { FileStatus } from '@contracts/files';
import type { UserRef } from '@contracts/platform';
import {
  AcrossShards,
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { LessThan } from 'typeorm';
import { FileRecord } from '../domain/file-record.ts';
import { FileMaintenance } from '../ports/file-maintenance.ts';
import { FileRecordEntity } from './entities/file-record.entity.ts';

/**
 * Walks the shards in maintenance transactions. The pending records are deleted in one statement that returns what it
 * deleted, so a record completed meanwhile is never counted. The rows a moved tenant left behind are skipped, and a
 * down shard is retried on the next run.
 */
@Injectable()
export class TypeOrmFileMaintenance extends FileMaintenance {
  constructor(private readonly maintenance: TenantMaintenanceSession) {
    super();
  }

  override async expireAbandoned(before: Date): Promise<readonly string[]> {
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
        .returning(['id', 'tenantId'])
        .execute();
      const rows = result.raw as readonly { id: string; tenant_id: string }[];
      return rows.map((row) => FileRecord.storageKeyOf(row.tenant_id, row.id));
    });
    return outcome.results.flatMap((shard) => shard.value);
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
}
