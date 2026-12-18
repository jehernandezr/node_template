/** A customer account joined to a login: the login, the business and the customer there. */
export interface CustomerLoginMember {
  readonly loginId: string;
  readonly tenantId: string;
  readonly customerId: string;
  readonly linkedAt: Date;
}
