import { Injectable } from '@nestjs/common';
import { FileStatus } from '@contracts/files';
import {
  TenantMaintenanceSession,
  TenantWriteFence,
} from '@platform/persistence';
import { LessThan } from 'typeorm';
import { FileRecord } from '../domain/file-record.ts';
import { AbandonedUploads } from '../ports/abandoned-uploads.ts';
import { FileRecordEntity } from './entities/file-record.entity.ts';

/**
 * Walks the shards and deletes, in each one, the pending records older than the cutoff in one statement that returns
 * what it deleted, so a record completed meanwhile is never counted. The rows a moved tenant left behind are skipped,
 * and a down shard is retried on the next run.
 */
@Injectable()
export class TypeOrmAbandonedUploads extends AbandonedUploads {
  constructor(private readonly maintenance: TenantMaintenanceSession) {
    super();
  }

  override async expire(before: Date): Promise<readonly string[]> {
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
}
