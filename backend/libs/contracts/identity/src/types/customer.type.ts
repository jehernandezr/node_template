import type { Page } from '@contracts/platform';
import type { CustomerStatus } from '../enums/customer.enum.ts';

/** Sign-up of a customer at the business of the tenant named by its slug. */
export interface CustomerSignUpRequest {
  tenant: string;
  email: string;
  password: string;
  displayName: string;
  locale: string;
}

/** Sign-in of a customer at the business of the tenant named by its slug. */
export interface CustomerSignInRequest {
  tenant: string;
  email: string;
  password: string;
}

/** Start of a guest's session at the business of the tenant named by its slug, to buy without an account. */
export interface CustomerGuestSessionRequest {
  tenant: string;
  email: string;
  displayName: string;
  locale: string;
}

/** The guests a customer took into their account: the guests that bought with the account's email. */
export interface CustomerGuestClaims {
  guestIds: string[];
}

/** A customer account of a business, as the customer and the business staff see it. */
export interface CustomerProfile {
  id: string;
  tenantId: string;
  email: string;
  displayName: string;
  locale: string;
  status: CustomerStatus;
  createdAt: string;
  emailVerifiedAt?: string;
}

/** Page of the customers of a business. */
export type CustomerPage = Page<CustomerProfile>;

/** Payload of `identity.customer.guest-claimed.v1`. */
export interface CustomerGuestClaimedPayload {
  tenantId: string;
  /** The guest whose purchases now belong to the customer. */
  guestId: string;
  customerId: string;
  claimedAt: string;
}
