import type { TokenAudience } from '@contracts/identity';

/** Audience of a staff access token: every audience except the customers of a business. */
export type StaffTokenAudience = Exclude<TokenAudience, TokenAudience.Customer>;

/** Options of `AccessTokenVerifier.verify`. */
export interface VerifyOptions {
  /** Staff audience that the `aud` claim must name; customer tokens go through `verifyCustomer`. */
  readonly audience: StaffTokenAudience;
}
