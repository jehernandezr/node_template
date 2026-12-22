import type { UserRef } from '@contracts/platform';
import type { FileStatus } from '../enums/files.enum.ts';

/** A file of the organization. Its bytes live in the storage; this is its metadata. */
export interface StoredFileView {
  id: string;
  fileName: string;
  contentType: string;
  /** Size in bytes the upload declared and the storage confirmed. */
  size: number;
  status: FileStatus;
  createdAt: string;
  /** When the upload was accepted; absent until then. */
  readyAt?: string;
  createdBy: UserRef;
  /** Base64 SHA-256 the storage checked on upload, when the intent gave one. */
  sha256?: string;
  /** When the file is deleted by its retention; absent when it is kept until deleted. */
  deleteAfter?: string;
}

/** Request to upload a file: what the client will send. */
export interface CreateUploadIntentRequest {
  fileName: string;
  contentType: string;
  size: number;
  /** Base64 SHA-256 of the bytes; the upload must then send it in `x-amz-checksum-sha256` and match it. */
  sha256?: string;
  /** Days to keep the file; it is deleted once they pass since the intent. */
  retentionDays?: number;
}

/** A header the client sends with a link. */
export interface FileLinkHeader {
  name: string;
  value: string;
}

/** A link that grants one upload or download until it expires. */
export interface FileLink {
  url: string;
  method: 'GET' | 'PUT';
  /** Headers the client sends exactly as given. */
  headers: FileLinkHeader[];
  expiresAt: string;
}

/** The new file and the link the client uploads its bytes to. */
export interface UploadIntent {
  file: StoredFileView;
  upload: FileLink;
}

/** A file addressed by its id. */
export interface FileRequest {
  fileId: string;
}

/** Input of the RPC that hides a user as the uploader of the files. */
export interface EraseFilesUserInput {
  user: UserRef;
}

/** Result of erasing the user in the files: since when the user is hidden until the purge anonymizes it. */
export interface EraseFilesUserResult {
  userId: string;
  erasedAt: string;
}

/** Input of the RPC that shows an erased user again before the purge. */
export interface RestoreFilesUserInput {
  user: UserRef;
}

/** Result of showing an erased user again: whether it was still hidden. */
export interface RestoreFilesUserResult {
  userId: string;
  restored: boolean;
}
