import type { Page } from '@contracts/platform';
import type { CustomerStatus, SocialProvider } from '../enums/customer.enum.ts';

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

/**
 * Sign-in of a customer at the business named by its slug with an ID token of an OpenID Connect provider. `nonce` is
 * the value the client generated for that token; a new account takes `displayName` and `locale`.
 */
export interface CustomerSocialSignInRequest {
  tenant: string;
  provider: SocialProvider;
  idToken: string;
  nonce: string;
  displayName?: string;
  locale: string;
}

/** A provider account the signed-in customer adds as a way to sign in. */
export interface CustomerSocialLinkRequest {
  provider: SocialProvider;
  idToken: string;
  nonce: string;
}

/** The provider account the customer removes from the ways to sign in. */
export interface CustomerSocialUnlinkRequest {
  provider: SocialProvider;
}

/** A provider account that signs in to the customer's account. */
export interface CustomerSocialIdentity {
  provider: SocialProvider;
  email?: string;
  linkedAt: string;
}

/** The provider accounts that sign in to the customer's account. */
export interface CustomerSocialIdentityList {
  items: CustomerSocialIdentity[];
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
