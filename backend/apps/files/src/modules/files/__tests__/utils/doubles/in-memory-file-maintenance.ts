import type { UserRef } from '@contracts/platform';
import type { AbandonedUpload } from '../../../domain/abandoned-upload.ts';
import type { FileRecord } from '../../../domain/file-record.ts';
import { FileMaintenance } from '../../../ports/file-maintenance.ts';
import type { InMemoryFileRecordRepository } from './in-memory-file-record.repository.ts';

/** The maintenance passes over the in-memory records of every tenant. */
export class InMemoryFileMaintenance extends FileMaintenance {
  constructor(private readonly records: InMemoryFileRecordRepository) {
    super();
  }

  override async expireAbandoned(
    before: Date,
  ): Promise<readonly AbandonedUpload[]> {
    return this.records.expirePending(before);
  }

  override async retainedUntil(
    before: Date,
    limit: number,
  ): Promise<readonly { tenantId: string; fileId: string }[]> {
    return this.records.retainedUntil(before, limit);
  }

  override async scanning(
    limit: number,
  ): Promise<readonly { tenantId: string; fileId: string }[]> {
    return this.records.scanning(limit);
  }

  override async readyBytesByTenant(): Promise<ReadonlyMap<string, number>> {
    return this.records.readyBytesByTenant();
  }

  override async replaceUploader(
    userId: string,
    replacement: UserRef,
  ): Promise<number> {
    return this.records.replaceUploader(userId, replacement);
  }

  override async lockedOf(
    tenantId: string,
    at: Date,
  ): Promise<readonly FileRecord[]> {
    return this.records.lockedOf(tenantId, at);
  }
}
