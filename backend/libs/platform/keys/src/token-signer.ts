import { JwkCodec } from '@platform/auth';
import type { PublicJwk } from '@platform/auth';
import type { KeyObject } from 'node:crypto';
import { KeysError } from './errors/keys-error.ts';

/**
 * Signs tokens other than access tokens (a ticket QR code, a playback token) as compact ES256 JWTs that a reader
 * checks offline with `publicKeys()`. An adapter supplies the key: `LocalTokenSigner` holds a P-256 key in the
 * process, `KmsTokenSigner` signs inside AWS KMS and never sees the private key.
 */
export abstract class TokenSigner {
  /**
   * Signs the claims as a compact JWT with `alg: ES256`, `typ: JWT` and the key's `kid`.
   * @param claims Claims of the token; `exp` and `nbf` in seconds are checked by `SignedTokenReader`.
   * @returns The compact JWT.
   */
  async sign(claims: object): Promise<string> {
    const header = { alg: 'ES256', typ: 'JWT', kid: await this.keyId() };
    const signingInput = [header, claims]
      .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
      .join('.');
    const signature = await this.signBytes(Buffer.from(signingInput));
    return `${signingInput}.${signature.toString('base64url')}`;
  }

  /**
   * The public JWKs that verify this signer's tokens, to publish or to load into an offline reader.
   * @returns One JWK per key the signer uses.
   */
  async publicKeys(): Promise<readonly PublicJwk[]> {
    return [JwkCodec.toPublicJwk(await this.publicKey(), await this.keyId())];
  }

  /**
   * The id of the signing key, written as `kid` in each token.
   * @returns The key id.
   */
  protected abstract keyId(): Promise<string>;

  /**
   * Signs bytes with ECDSA P-256 and SHA-256.
   * @param input Bytes to sign.
   * @returns The 64-byte `r || s` signature that JWS requires for ES256.
   */
  protected abstract signBytes(input: Buffer): Promise<Buffer>;

  /**
   * The public half of the signing key.
   * @returns The P-256 public key.
   */
  protected abstract publicKey(): Promise<KeyObject>;

  /**
   * Converts an ECDSA signature from ASN.1 DER, as KMS returns it, to the `r || s` form of ES256.
   * @param der DER `SEQUENCE { INTEGER r, INTEGER s }`.
   * @returns The 64-byte signature.
   * @throws KeysError (`PLATFORM.KEYS.MALFORMED_SIGNATURE`) if the bytes are not a P-256 DER signature.
   */
  static p1363FromDer(der: Buffer): Buffer {
    const integers: Buffer[] = [];
    let offset = der[0] === 0x30 ? 2 + (der[1] & 0x80 ? der[1] & 0x7f : 0) : -1;
    while (offset > 0 && offset < der.length && integers.length < 2) {
      const length = der[offset + 1];
      if (der[offset] !== 0x02 || length === undefined) {
        break;
      }
      integers.push(der.subarray(offset + 2, offset + 2 + length));
      offset += 2 + length;
    }
    const [r, s] = integers.map((value) => {
      const trimmed = value.subarray(value.findIndex((byte) => byte !== 0));
      return trimmed.length > 32 ? null : trimmed;
    });
    if (integers.length !== 2 || offset !== der.length || !r || !s) {
      throw KeysError.malformedSignature();
    }
    return Buffer.concat([
      Buffer.alloc(32 - r.length),
      r,
      Buffer.alloc(32 - s.length),
      s,
    ]);
  }
}
