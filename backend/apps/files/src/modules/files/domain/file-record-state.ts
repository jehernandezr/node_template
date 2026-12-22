import type { FileRejection, FileStatus, RecordClass } from '@contracts/files';
import type { UserRef } from '@contracts/platform';

/** State of a file record as stored. `version` is missing until it is saved for the first time. */
export interface FileRecordState {
  readonly id: string;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
  readonly status: FileStatus;
  readonly createdBy: UserRef;
  readonly createdAt: Date;
  readonly readyAt?: Date;
  /** Base64 SHA-256 the upload must match. */
  readonly sha256?: string;
  /** Multipart upload the storage opened for a file that goes up in parts. */
  readonly multipartUploadId?: string;
  /** Why the file was rejected. */
  readonly rejection?: FileRejection;
  /** When the retention deletes the file. */
  readonly deleteAfter?: Date;
  /** Until when the bytes are under a compliance lock and the file cannot be deleted. */
  readonly lockedUntil?: Date;
  /** Kind of legal record of a stored document, which set its lock. */
  readonly recordClass?: RecordClass;
  /** The uploader is erased and its files show the erased uploader until the purge anonymizes them. */
  readonly uploaderErased?: boolean;
  readonly version?: number;
}
