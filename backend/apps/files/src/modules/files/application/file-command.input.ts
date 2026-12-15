import type { UserRef } from '@contracts/platform';

/** A file of the active tenant and who acts on it. */
export interface FileCommandInput {
  readonly tenantId: string;
  readonly actor: UserRef;
  readonly fileId: string;
}
