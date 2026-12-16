import type { AuthMethodReference } from '@contracts/identity';

/** What `TokensFacade.issueCustomer` signs for a session of a business's customer. */
export interface CustomerTokenInput {
  readonly customerId: string;
  /** The business the customer belongs to: claims `tid` and `htid`. */
  readonly tenantId: string;
  readonly sessionId: string;
  readonly authMethods: readonly AuthMethodReference[];
  readonly authTime: Date;
  /** Absolute cap of the session (claim `sxp`). */
  readonly sessionExpiresAt: Date;
}
