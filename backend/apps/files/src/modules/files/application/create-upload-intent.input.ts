import type { UserRef } from '@contracts/platform';

/** An upload the client declares before sending the bytes. */
export interface CreateUploadIntentInput {
  readonly tenantId: string;
  readonly actor: UserRef;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
  /** Base64 SHA-256 the upload must match. */
  readonly sha256?: string;
  /** Days to keep the file before its retention deletes it. */
  readonly retentionDays?: number;
}
