import type { FileRecord } from '../domain/file-record.ts';

/** File records of the active tenant. */
export abstract class FileRecordRepository {
  /**
   * Reads a record from the primary.
   * @param fileId Id of the file.
   * @returns The record, or `null`.
   */
  abstract find(fileId: string): Promise<FileRecord | null>;

  /**
   * Stores a new upload intent in the tenant's shard.
   * @param record Record to insert.
   * @returns The record as stored, with its version.
   */
  abstract insert(record: FileRecord): Promise<FileRecord>;

  /**
   * Saves a changed record if nobody changed it since it was read.
   * @param record Record to save.
   * @returns The record as stored.
   * @throws OptimisticLockError if its version changed.
   */
  abstract update(record: FileRecord): Promise<FileRecord>;

  /**
   * Deletes a record if nobody changed it since it was read.
   * @param record Record to delete.
   * @throws OptimisticLockError if its version changed.
   */
  abstract remove(record: FileRecord): Promise<void>;

  /**
   * Bytes the tenant's files take or reserve: the ready ones and the pending intents, by their declared size.
   * @returns The total in bytes.
   */
  abstract storedBytes(): Promise<number>;
}
