/** A customer account at one business, joined to the signed-in customer's login. */
export interface CustomerLinkedAccount {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  customerId: string;
  linkedAt: string;
  /** Whether it is the account of the current session. */
  current: boolean;
}

/** The accounts joined under the customer's login; empty while the account stands alone. */
export interface CustomerLinkList {
  items: CustomerLinkedAccount[];
}

/** Joins the customer's account at another business, proved with that account's password. */
export interface LinkCustomerAccountRequest {
  tenant: string;
  password: string;
}

/** Business whose account leaves the login. */
export interface UnlinkCustomerAccountRequest {
  tenantId: string;
}

/** Business of the login where the customer opens a session. */
export interface SwitchCustomerBusinessRequest {
  tenantId: string;
}
