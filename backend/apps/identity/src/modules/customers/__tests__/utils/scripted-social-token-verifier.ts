import { IdentityErrorCode, type SocialProvider } from '@contracts/identity';
import { IdentityError } from '../../../../shared/errors/identity.error.ts';
import type { VerifiedSocialIdentity } from '../../domain/verified-social-identity.ts';
import { SocialTokenVerifier } from '../../ports/social-token-verifier.ts';

/** ID tokens the test issues: each one is valid once, for the identity it was issued with. */
export class ScriptedSocialTokenVerifier extends SocialTokenVerifier {
  private readonly tokens = new Map<string, VerifiedSocialIdentity>();

  /**
   * A token that proves an identity once.
   * @param identity What the provider asserts.
   * @returns The token.
   */
  issue(identity: VerifiedSocialIdentity): string {
    const token = `token-${this.tokens.size + 1}`;
    this.tokens.set(token, identity);
    return token;
  }

  override async verify(
    provider: SocialProvider,
    idToken: string,
  ): Promise<VerifiedSocialIdentity> {
    const identity = this.tokens.get(idToken);
    if (identity === undefined || identity.provider !== provider) {
      throw new IdentityError(IdentityErrorCode.AuthInvalidCredentials);
    }
    this.tokens.delete(idToken);
    return identity;
  }
}
