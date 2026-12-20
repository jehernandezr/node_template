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

/** A phone the signed-in customer wants to verify, in E.164. */
export interface CustomerPhoneVerificationRequest {
  phone: string;
}

/** The code the customer received by SMS. */
export interface CustomerPhoneCodeRequest {
  code: string;
}

/** Request of a sign-in code by SMS to the verified phone of a customer of the business named by its slug. */
export interface CustomerSignInCodeRequest {
  tenant: string;
  phone: string;
}

/** Sign-in of a customer with the code sent by SMS to their verified phone. */
export interface CustomerCodeSignInRequest {
  tenant: string;
  phone: string;
  code: string;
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
  /** Verified phone in E.164; a phone is only stored once its code is confirmed. */
  phone?: string;
  phoneVerifiedAt?: string;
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
