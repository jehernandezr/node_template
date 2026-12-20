import type { SocialProvider } from '@contracts/identity';
import type { VerifiedSocialIdentity } from '../domain/verified-social-identity.ts';

/** Checks ID tokens of OpenID Connect providers. */
export abstract class SocialTokenVerifier {
  /**
   * Checks the signature, issuer, audience, lifetime and nonce of an ID token, and spends the nonce.
   * @param provider Provider that issued the token.
   * @param idToken The ID token.
   * @param nonce The value the client generated for the token.
   * @returns What the provider asserts about the person.
   * @throws IdentityError `IDENTITY.CUSTOMER.SOCIAL_PROVIDER_UNAVAILABLE` if the provider is not configured.
   * @throws IdentityError `IDENTITY.AUTH.INVALID_CREDENTIALS` for a token that does not pass or a nonce already spent.
   */
  abstract verify(
    provider: SocialProvider,
    idToken: string,
    nonce: string,
  ): Promise<VerifiedSocialIdentity>;
}
