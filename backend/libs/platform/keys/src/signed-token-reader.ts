import { AuthenticationError, JwkCodec, JwtCodec } from '@platform/auth';
import type { PublicJwk } from '@platform/auth';
import type { KeyObject } from 'node:crypto';

/**
 * Reads the tokens a `TokenSigner` signs, offline, with the public keys it published. It accepts only ES256, a known
 * `kid`, a valid signature and, when the token carries them, `nbf` and `exp` (seconds) around the given instant.
 */
export class SignedTokenReader {
  private readonly keys: ReadonlyMap<string, KeyObject>;

  constructor(publicKeys: readonly PublicJwk[]) {
    this.keys = new Map(
      publicKeys.map((jwk) => [jwk.kid, JwkCodec.publicKeyFromJwk(jwk)]),
    );
  }

  /**
   * The claims of a valid token.
   * @param token Compact JWT.
   * @param at Instant the token must be valid at.
   * @returns The claims, or `null` when the token is malformed, unknown, forged, not yet valid or expired.
   */
  read(token: string, at: Date): Readonly<Record<string, unknown>> | null {
    let parsed;
    try {
      parsed = JwtCodec.parse(token);
    } catch (error) {
      if (error instanceof AuthenticationError) {
        return null;
      }
      throw error;
    }
    const key =
      parsed.header.alg === 'ES256' && typeof parsed.header.kid === 'string'
        ? this.keys.get(parsed.header.kid)
        : undefined;
    if (key === undefined || !JwtCodec.verifySignature(parsed, key)) {
      return null;
    }
    const seconds = at.getTime() / 1000;
    const { exp, nbf } = parsed.claims;
    if (
      (exp !== undefined && !(typeof exp === 'number' && seconds < exp)) ||
      (nbf !== undefined && !(typeof nbf === 'number' && seconds >= nbf))
    ) {
      return null;
    }
    return parsed.claims;
  }
}
