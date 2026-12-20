import type { SocialProvider } from '@contracts/identity';

/** What an OpenID Connect provider asserts in an ID token whose signature, issuer, audience and nonce passed. */
export interface VerifiedSocialIdentity {
  readonly provider: SocialProvider;
  /** The provider's stable id of the person (`sub`). */
  readonly subject: string;
  readonly email?: string;
  readonly emailVerified: boolean;
  readonly name?: string;
}
