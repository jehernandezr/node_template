import type { UserRef } from '@contracts/platform';

/** A file's upload was accepted: its bytes can be read. */
export interface FileReadyPayload {
  tenantId: string;
  fileId: string;
  contentType: string;
  size: number;
  createdBy: UserRef;
  readyAt: string;
}

/** The storage created an object, as its own event notification reports it. */
export interface StorageObjectCreatedPayload {
  key: string;
  size: number;
}

/** A file and its bytes were deleted. */
export interface FileDeletedPayload {
  tenantId: string;
  fileId: string;
  deletedAt: string;
}
