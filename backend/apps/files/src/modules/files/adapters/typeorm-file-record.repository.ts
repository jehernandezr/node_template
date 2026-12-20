import { Injectable } from '@nestjs/common';
import {
  OptimisticLockError,
  RepositoryKit,
  TenantIsolatedRepository,
  UserErasures,
} from '@platform/persistence';
import type { EntityManager } from 'typeorm';
import type { FileRecord } from '../domain/file-record.ts';
import { FileRecordRepository } from '../ports/file-record.repository.ts';
import { FileRecordEntity } from './entities/file-record.entity.ts';
import { FileRecordMapper } from './file-record.mapper.ts';

/** `FileRecordRepository` over `files` in the tenant's shard. */
@Injectable()
export class TypeOrmFileRecordRepository
  extends TenantIsolatedRepository
  implements FileRecordRepository
{
  constructor(
    kit: RepositoryKit,
    private readonly erasures: UserErasures,
  ) {
    super(kit);
  }

  async find(fileId: string): Promise<FileRecord | null> {
    const tenantId = this.tenantId();
    return this.readPrimary(async (manager) => {
      const row = await manager.findOneBy(FileRecordEntity, {
        id: fileId,
        tenantId,
      });
      if (row === null) {
        return null;
      }
      const erased = await this.erasures.erasedAmong(manager, [
        row.createdBy ?? '',
      ]);
      return FileRecordMapper.toDomain(row, erased.size > 0);
    });
  }

  async insert(record: FileRecord): Promise<FileRecord> {
    const tenantId = this.tenantId();
    const row = FileRecordMapper.toRow(record, tenantId);
    await this.insertOwned(FileRecordEntity, row);
    return this.reload(row.id, tenantId);
  }

  async update(record: FileRecord): Promise<FileRecord> {
    const tenantId = this.tenantId();
    await this.updateOwned(
      FileRecordEntity,
      FileRecordMapper.toRow(record, tenantId),
    );
    return this.reload(record.id, tenantId);
  }

  async remove(record: FileRecord): Promise<void> {
    const tenantId = this.tenantId();
    const version = record.snapshot().version ?? 0;
    await this.write(async (manager: EntityManager) => {
      const result = await manager.delete(FileRecordEntity, {
        id: record.id,
        tenantId,
        version,
      });
      if (!result.affected) {
        throw new OptimisticLockError('files', version);
      }
    });
  }

  private async reload(id: string, tenantId: string): Promise<FileRecord> {
    const row = await this.write((manager) =>
      manager.findOneByOrFail(FileRecordEntity, { id, tenantId }),
    );
    return FileRecordMapper.toDomain(row);
  }
}
