import type { FileRejection, FileStatus, RecordClass } from '@contracts/files';
import { FileRecord } from '../domain/file-record.ts';
import { FileRecordEntity } from './entities/file-record.entity.ts';

/** Converts between `FileRecord` and its `files` row. */
export class FileRecordMapper {
  /**
   * Rebuilds the domain record from its `files` row, reading the `bigint` size as a number.
   * @param row Stored row.
   * @param uploaderErased Whether the uploader is marked erased in the shard.
   * @returns The record.
   */
  static toDomain(row: FileRecordEntity, uploaderErased = false): FileRecord {
    return FileRecord.rehydrate({
      id: row.id,
      fileName: row.fileName,
      contentType: row.contentType,
      size: Number(row.size),
      status: row.status as FileStatus,
      createdBy: {
        userId: row.createdBy ?? '',
        homeTenantId: row.createdByHomeTenantId,
      },
      createdAt: row.createdAt ?? new Date(0),
      ...(row.readyAt === null ? {} : { readyAt: row.readyAt }),
      ...(row.sha256 === null ? {} : { sha256: row.sha256 }),
      ...(row.multipartUploadId === null
        ? {}
        : { multipartUploadId: row.multipartUploadId }),
      ...(row.rejection === null
        ? {}
        : { rejection: row.rejection as FileRejection }),
      ...(row.deleteAfter === null ? {} : { deleteAfter: row.deleteAfter }),
      ...(row.lockedUntil === null ? {} : { lockedUntil: row.lockedUntil }),
      ...(row.recordClass === null
        ? {}
        : { recordClass: row.recordClass as RecordClass }),
      ...(row.version === undefined ? {} : { version: row.version }),
      ...(uploaderErased ? { uploaderErased } : {}),
    });
  }

  /**
   * Writes the record into a `files` row of the tenant, with its uploader as author.
   * @param record Record to store.
   * @param tenantId Owning tenant.
   * @returns The row.
   */
  static toRow(record: FileRecord, tenantId: string): FileRecordEntity {
    const state = record.snapshot();
    const row = new FileRecordEntity();
    row.id = state.id;
    row.tenantId = tenantId;
    row.fileName = state.fileName;
    row.contentType = state.contentType;
    row.size = String(state.size);
    row.status = state.status;
    row.createdBy = state.createdBy.userId;
    row.createdByHomeTenantId = state.createdBy.homeTenantId;
    row.updatedBy = state.createdBy.userId;
    row.createdAt = state.createdAt;
    row.readyAt = state.readyAt ?? null;
    row.sha256 = state.sha256 ?? null;
    row.multipartUploadId = state.multipartUploadId ?? null;
    row.rejection = state.rejection ?? null;
    row.deleteAfter = state.deleteAfter ?? null;
    row.lockedUntil = state.lockedUntil ?? null;
    row.recordClass = state.recordClass ?? null;
    if (state.version !== undefined) {
      row.version = state.version;
    }
    return row;
  }
}
