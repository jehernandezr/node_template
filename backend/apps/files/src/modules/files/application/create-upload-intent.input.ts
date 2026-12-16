import type { UserRef } from '@contracts/platform';

/** An upload the client declares before sending the bytes. */
export interface CreateUploadIntentInput {
  readonly tenantId: string;
  readonly actor: UserRef;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
}
