/** A customer added to a group, until `expiresAt` if it has one. */
export interface CustomerGroupMember {
  readonly id: string;
  readonly tenantId: string;
  readonly groupId: string;
  readonly customerId: string;
  readonly addedAt: Date;
  readonly expiresAt: Date | null;
}
