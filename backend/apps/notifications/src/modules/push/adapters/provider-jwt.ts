import { sign, type KeyObject } from 'node:crypto';

/** Algorithm of a token a push provider accepts. */
export type ProviderJwtAlgorithm = 'ES256' | 'RS256';

/** Compact JWTs the push providers ask for: the APNs provider token, the VAPID claim and the Google OAuth assertion. */
export class ProviderJwt {
  /**
   * Signs a compact JWT.
   * @param algorithm `ES256` for an EC P-256 key, `RS256` for an RSA key.
   * @param key Private key that signs.
   * @param claims Payload of the token.
   * @param header Extra header fields, such as `kid`.
   * @returns The token as `header.payload.signature`.
   */
  static sign(
    algorithm: ProviderJwtAlgorithm,
    key: KeyObject,
    claims: Record<string, unknown>,
    header: Record<string, string> = {},
  ): string {
    const encode = (value: object): string =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    const input = `${encode({ alg: algorithm, typ: 'JWT', ...header })}.${encode(claims)}`;
    const signature = sign(
      'sha256',
      Buffer.from(input),
      algorithm === 'ES256' ? { key, dsaEncoding: 'ieee-p1363' } : key,
    );
    return `${input}.${signature.toString('base64url')}`;
  }
}
