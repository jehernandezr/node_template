import { FileRejection, FileStatus, type RecordClass } from '@contracts/files';
import { DurationMs } from '@platform/kernel';
import type { UserRef } from '@contracts/platform';
import { FilesError } from './files.error.ts';

/** What the storage holds under a record's key after the client uploaded. */
export interface UploadedObject {
  readonly size: number;
  readonly contentType: string;
  /** Base64 SHA-256 the storage checked, if the upload carried one. */
  readonly sha256?: string;
}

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

/** What a new upload intent declares. */
export interface NewFileRecord {
  readonly id: string;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
  readonly sha256?: string;
  readonly retentionDays?: number;
  readonly multipartUploadId?: string;
  readonly createdBy: UserRef;
  readonly now: Date;
}

/** A document another service generated, stored ready and locked. */
export interface NewLockedDocument {
  readonly id: string;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
  readonly sha256: string;
  /** When its compliance lock ends; its retention deletes it then. */
  readonly lockedUntil: Date;
  /** Kind of legal record that set the lock, null when the caller gave days. */
  readonly recordClass: RecordClass | null;
  readonly createdBy: UserRef;
  readonly now: Date;
}

/**
 * A file's metadata and lifecycle. It starts `PendingUpload`; completing it with
 * what the storage holds moves it to `Scanning` when the size and type are the
 * declared ones and rejects it (`Rejected`) otherwise. The malware scan then
 * accepts it (`Ready`) or rejects it. `Ready` and `Rejected` are final.
 */
export class FileRecord {
  private constructor(private state: FileRecordState) {}

  /**
   * Registers an upload intent.
   * @param file Name, type, size, author and time.
   * @returns The record, pending its upload.
   */
  static create(file: NewFileRecord): FileRecord {
    return new FileRecord({
      id: file.id,
      fileName: file.fileName,
      contentType: file.contentType,
      size: file.size,
      ...(file.sha256 === undefined ? {} : { sha256: file.sha256 }),
      ...(file.multipartUploadId === undefined
        ? {}
        : { multipartUploadId: file.multipartUploadId }),
      ...(file.retentionDays === undefined
        ? {}
        : {
            deleteAfter: new Date(
              file.now.getTime() + file.retentionDays * DurationMs.Day,
            ),
          }),
      status: FileStatus.PendingUpload,
      createdBy: file.createdBy,
      createdAt: file.now,
    });
  }

  /**
   * Registers a document a service generated: it is ready at once and locked for its days, and its retention deletes it
   * when the lock ends.
   * @param document Name, type, size, checksum, lock, author and time.
   * @returns The ready, locked record.
   */
  static lockedDocument(document: NewLockedDocument): FileRecord {
    const lockedUntil = document.lockedUntil;
    return new FileRecord({
      id: document.id,
      fileName: document.fileName,
      contentType: document.contentType,
      size: document.size,
      sha256: document.sha256,
      status: FileStatus.Ready,
      createdBy: document.createdBy,
      createdAt: document.now,
      readyAt: document.now,
      lockedUntil,
      deleteAfter: lockedUntil,
      ...(document.recordClass === null
        ? {}
        : { recordClass: document.recordClass }),
    });
  }

  /**
   * Rebuilds a stored record.
   * @param state Stored state.
   * @returns The record.
   */
  static rehydrate(state: FileRecordState): FileRecord {
    return new FileRecord(state);
  }

  /** UUIDv7 that names the file in the API, the row and the storage key. */
  get id(): string {
    return this.state.id;
  }

  /** Multipart upload of a file that goes up in parts; absent for a single upload. */
  get multipartUploadId(): string | null {
    return this.state.multipartUploadId ?? null;
  }

  /** Declared size in bytes. */
  get size(): number {
    return this.state.size;
  }

  /** Current status. */
  get status(): FileStatus {
    return this.state.status;
  }

  /**
   * Storage key of the bytes: the tenant first, so a tenant's files share a prefix.
   * @param tenantId Owning tenant.
   * @returns The key.
   */
  storageKey(tenantId: string): string {
    return FileRecord.storageKeyOf(tenantId, this.state.id);
  }

  /**
   * Storage key of a file's bytes without its record.
   * @param tenantId Owning tenant.
   * @param fileId Id of the file.
   * @returns The key.
   */
  static storageKeyOf(tenantId: string, fileId: string): string {
    return `${tenantId}/${fileId}`;
  }

  /**
   * The stored state.
   * @returns A read-only copy.
   */
  snapshot(): FileRecordState {
    return this.state;
  }

  /**
   * Checks a pending upload against what the storage holds: a match waits for its malware scan, anything else is
   * rejected as a mismatch. A record past `PendingUpload` does not change.
   * @param uploaded Size, type and checksum of the stored object; a record with a checksum needs the same one.
   * @returns `true` when the status changed.
   */
  complete(uploaded: UploadedObject): boolean {
    if (this.state.status !== FileStatus.PendingUpload) {
      return false;
    }
    const matches =
      uploaded.size === this.state.size &&
      uploaded.contentType === this.state.contentType &&
      (this.state.sha256 === undefined ||
        uploaded.sha256 === this.state.sha256);
    this.state = matches
      ? { ...this.state, status: FileStatus.Scanning }
      : {
          ...this.state,
          status: FileStatus.Rejected,
          rejection: FileRejection.Mismatch,
        };
    return true;
  }

  /**
   * Settles the malware scan of a scanning file: clean bytes make it ready, any other verdict rejects it. A record
   * that is not scanning does not change.
   * @param clean Whether the scan found the bytes clean.
   * @param now Time of the verdict.
   * @returns `true` when the status changed.
   */
  settleScan(clean: boolean, now: Date): boolean {
    if (this.state.status !== FileStatus.Scanning) {
      return false;
    }
    this.state = clean
      ? { ...this.state, status: FileStatus.Ready, readyAt: now }
      : {
          ...this.state,
          status: FileStatus.Rejected,
          rejection: FileRejection.Malware,
        };
    return true;
  }

  /** End of the compliance lock, or `null` when the file is not locked. */
  get lockedUntil(): Date | null {
    return this.state.lockedUntil ?? null;
  }

  /**
   * Checks that the file can be deleted at a moment: a locked file cannot until its lock ends.
   * @param now Time of the deletion.
   * @throws FilesError `FILE.LOCKED` while the lock lasts.
   */
  ensureDeletable(now: Date): void {
    if (this.state.lockedUntil !== undefined && now < this.state.lockedUntil) {
      throw FilesError.locked();
    }
  }

  /** Why the file was rejected, or `null` when it was not. */
  get rejection(): FileRejection | null {
    return this.state.rejection ?? null;
  }
}
