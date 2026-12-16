/** A customer and the business (tenant) whose shard holds their account. */
export interface CustomerRef {
  readonly customerId: string;
  readonly tenantId: string;
}
