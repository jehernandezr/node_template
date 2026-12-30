import type { RequestContextStore } from '@platform/observability';
import { FileStatus } from '@contracts/files';
import type { UserRef } from '@contracts/platform';
import { OptimisticLockError } from '@platform/persistence';
import type { AbandonedUpload } from '../../../domain/abandoned-upload.ts';
import { FileRecord } from '../../../domain/file-record.ts';
import type { FileRecordState } from '../../../domain/file-record-state.ts';
import { FileRecordRepository } from '../../../ports/file-record.repository.ts';

/** File records in memory, separated by the request context tenant and versioned like the database. */
export class InMemoryFileRecordRepository extends FileRecordRepository {
  private readonly rows = new Map<
    string,
    FileRecordState & { tenantId: string }
  >();

  constructor(private readonly context: RequestContextStore) {
    super();
  }

  override async find(fileId: string): Promise<FileRecord | null> {
    const row = this.visible(fileId);
    return row === undefined ? null : FileRecord.rehydrate(row);
  }

  override async insert(record: FileRecord): Promise<FileRecord> {
    const state = { ...record.snapshot(), version: 1, tenantId: this.tenant() };
    this.rows.set(state.id, state);
    return FileRecord.rehydrate(state);
  }

  override async update(record: FileRecord): Promise<FileRecord> {
    const state = record.snapshot();
    const stored = this.current(state);
    const next = {
      ...state,
      version: (state.version ?? 0) + 1,
      tenantId: stored.tenantId,
    };
    this.rows.set(state.id, next);
    return FileRecord.rehydrate(next);
  }

  override async remove(record: FileRecord): Promise<void> {
    this.rows.delete(this.current(record.snapshot()).id);
  }

  override async storedBytes(): Promise<number> {
    const tenantId = this.tenant();
    return [...this.rows.values()]
      .filter(
        (row) =>
          row.tenantId === tenantId && row.status !== FileStatus.Rejected,
      )
      .reduce((total, row) => total + row.size, 0);
  }

  /**
   * Files of every tenant whose retention ended before a moment, as the maintenance pass lists them.
   * @param before Files whose `deleteAfter` is before this moment are listed.
   * @param limit Most files listed.
   * @returns The tenant and id of each file.
   */
  retainedUntil(
    before: Date,
    limit: number,
  ): { tenantId: string; fileId: string }[] {
    return [...this.rows.values()]
      .filter(
        (row) =>
          row.deleteAfter !== undefined &&
          row.deleteAfter.getTime() < before.getTime(),
      )
      .slice(0, limit)
      .map((row) => ({ tenantId: row.tenantId, fileId: row.id }));
  }

  /**
   * Files of one tenant still locked at a moment, as the maintenance pass lists them.
   * @param tenantId Tenant.
   * @param at Moment the lock must outlast.
   * @returns The locked records.
   */
  lockedOf(tenantId: string, at: Date): FileRecord[] {
    return [...this.rows.values()]
      .filter(
        (row) =>
          row.tenantId === tenantId &&
          row.lockedUntil !== undefined &&
          row.lockedUntil.getTime() > at.getTime(),
      )
      .map((row) => FileRecord.rehydrate(row));
  }

  /**
   * The scanning files of every tenant, oldest first, as the maintenance pass lists them.
   * @param limit Most files listed.
   * @returns The tenant and id of each file.
   */
  scanning(limit: number): { tenantId: string; fileId: string }[] {
    return [...this.rows.values()]
      .filter((row) => row.status === FileStatus.Scanning)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(0, limit)
      .map((row) => ({ tenantId: row.tenantId, fileId: row.id }));
  }

  /**
   * Bytes of the ready files of each tenant, as the maintenance pass reads them.
   * @returns The total of each tenant with ready files.
   */
  readyBytesByTenant(): Map<string, number> {
    const totals = new Map<string, number>();
    for (const row of this.rows.values()) {
      if (row.status === FileStatus.Ready) {
        totals.set(row.tenantId, (totals.get(row.tenantId) ?? 0) + row.size);
      }
    }
    return totals;
  }

  /**
   * Deletes the pending records of every tenant created before a moment, as the maintenance pass does.
   * @param before Records created before this moment are deleted.
   * @returns The storage key and multipart upload of each deleted record.
   */
  expirePending(before: Date): AbandonedUpload[] {
    const expired = [...this.rows.values()].filter(
      (row) =>
        row.status === FileStatus.PendingUpload &&
        row.createdAt.getTime() < before.getTime(),
    );
    for (const row of expired) {
      this.rows.delete(row.id);
    }
    return expired.map((row) => ({
      key: FileRecord.storageKeyOf(row.tenantId, row.id),
      ...(row.multipartUploadId === undefined
        ? {}
        : { multipartUploadId: row.multipartUploadId }),
    }));
  }

  /**
   * Puts another user in place of an erased uploader in every tenant, as the maintenance pass does.
   * @param userId Erased user.
   * @param replacement User left in its place.
   * @returns How many records changed.
   */
  replaceUploader(userId: string, replacement: UserRef): number {
    const uploaded = [...this.rows.values()].filter(
      (row) => row.createdBy.userId === userId,
    );
    for (const row of uploaded) {
      this.rows.set(row.id, { ...row, createdBy: { ...replacement } });
    }
    return uploaded.length;
  }

  private current(
    state: FileRecordState,
  ): FileRecordState & { tenantId: string } {
    const stored = this.visible(state.id);
    if (stored === undefined || stored.version !== state.version) {
      throw new OptimisticLockError('files', state.version ?? 0);
    }
    return stored;
  }

  private visible(
    fileId: string,
  ): (FileRecordState & { tenantId: string }) | undefined {
    const row = this.rows.get(fileId);
    return row?.tenantId === this.tenant() ? row : undefined;
  }

  private tenant(): string {
    const tenantId = this.context.current()?.tenantId;
    if (tenantId === undefined) {
      throw new Error('a tenant in the request context is required');
    }
    return tenantId;
  }
}
