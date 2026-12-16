import type { CustomerGrantSubject } from '@contracts/identity';

/** A rule set or a single permission given to a group or a customer, until `expiresAt` if it has one. */
export interface CustomerGrant {
  readonly id: string;
  readonly tenantId: string;
  readonly subject: CustomerGrantSubject;
  readonly subjectId: string;
  readonly ruleSetId: string | null;
  readonly permission: string | null;
  readonly expiresAt: Date | null;
  readonly createdAt: Date;
}
