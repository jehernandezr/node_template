import type { FileLink, StoredFileView } from '@contracts/files';
import type { SignedUrl } from '@platform/files';
import { FilesDefaults } from '../../../shared/constants/files-defaults.constants.ts';
import type { FileRecord } from '../domain/file-record.ts';

/** Converts records and signed links into the contract views. */
export class FileViews {
  /**
   * Converts a record into the contract's `StoredFileView`, with ISO dates.
   * @param record File record.
   * @returns The contract view.
   */
  static of(record: FileRecord): StoredFileView {
    const state = record.snapshot();
    return {
      id: state.id,
      fileName: state.fileName,
      contentType: state.contentType,
      size: state.size,
      status: state.status,
      createdAt: state.createdAt.toISOString(),
      ...(state.readyAt === undefined
        ? {}
        : { readyAt: state.readyAt.toISOString() }),
      createdBy:
        state.uploaderErased === true
          ? { ...FilesDefaults.erasedUploader }
          : state.createdBy,
      ...(state.sha256 === undefined ? {} : { sha256: state.sha256 }),
      ...(state.deleteAfter === undefined
        ? {}
        : { deleteAfter: state.deleteAfter.toISOString() }),
      ...(state.rejection === undefined ? {} : { rejection: state.rejection }),
      ...(state.lockedUntil === undefined
        ? {}
        : { lockedUntil: state.lockedUntil.toISOString() }),
      ...(state.recordClass === undefined
        ? {}
        : { recordClass: state.recordClass }),
    };
  }

  /**
   * The view of a signed link.
   * @param link Link from the storage.
   * @returns The contract view.
   */
  static link(link: SignedUrl): FileLink {
    return {
      url: link.url,
      method: link.method,
      headers: Object.entries(link.headers).map(([name, value]) => ({
        name,
        value,
      })),
      expiresAt: link.expiresAt.toISOString(),
    };
  }
}
