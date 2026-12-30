import {
  constants,
  createHmac,
  sign,
  timingSafeEqual,
  verify,
} from 'node:crypto';
import { IntegrationError } from '../errors/integration-error.ts';
import type { KeyObject } from 'node:crypto';

/** Signature algorithms of partner messages (RFC 7518). */
export enum JwsAlgorithm {
  /** RSASSA-PKCS1-v1_5 with SHA-256. */
  Rs256 = 'RS256',
  /** RSASSA-PSS with SHA-256, the one open banking profiles ask for. */
  Ps256 = 'PS256',
  /** ECDSA on P-256 with SHA-256. */
  Es256 = 'ES256',
  /** HMAC with SHA-256 over a secret shared with the partner. */
  Hs256 = 'HS256',
}

/** A key of a partner exchange: its id, the only algorithm it is used with and the key itself. */
export interface JwsKey {
  /** `kid` the messages it signs carry. */
  readonly keyId: string;
  readonly algorithm: JwsAlgorithm;
  /** Private key or HMAC secret to sign; public key or the same secret to verify. */
  readonly key: KeyObject;
}

/** What `Jws.verify` returns: the payload and the key that signed it. */
export interface VerifiedMessage {
  readonly payload: Uint8Array;
  readonly keyId: string;
  /** Protected header of the message. */
  readonly header: Readonly<Record<string, unknown>>;
}

/**
 * Signs and verifies partner messages as compact JWS (RFC 7515), with the payload inside or detached (sent as the body
 * while the signature travels in a header). The verifier picks the key by `kid` and uses the algorithm that key was
 * registered with: the `alg` of the header must match it, never chooses it. Pure stateless utility.
 */
export class Jws {
  private static readonly SEGMENT = /^[A-Za-z0-9_-]*$/;

  /**
   * Produces the compact JWS a partner verifies, with the key id and its algorithm in the protected header.
   * @param payload Bytes to sign.
   * @param key Signing key.
   * @param options `detached` leaves the payload out of the token; `header` adds protected header fields.
   * @returns The compact JWS, `<header>..<signature>` when detached.
   */
  static sign(
    payload: Uint8Array,
    key: JwsKey,
    options: {
      readonly detached?: boolean;
      readonly header?: Readonly<Record<string, unknown>>;
    } = {},
  ): string {
    const header = Buffer.from(
      JSON.stringify({ ...options.header, alg: key.algorithm, kid: key.keyId }),
    ).toString('base64url');
    const body = Buffer.from(payload).toString('base64url');
    const signature = Jws.signature(key, Buffer.from(`${header}.${body}`));
    return `${header}.${options.detached === true ? '' : body}.${signature.toString('base64url')}`;
  }

  /**
   * Verifies a message against the keys known for its partner.
   * @param token Compact JWS.
   * @param keys Keys the partner signs with.
   * @param detachedPayload The payload when the token was detached; `null` when it travels inside.
   * @returns The payload, the key id and the header.
   * @throws IntegrationError `InvalidSignature` if the token is malformed, names an unknown key or another algorithm,
   * or its signature does not verify.
   */
  static verify(
    token: string,
    keys: readonly JwsKey[],
    detachedPayload: Uint8Array | null = null,
  ): VerifiedMessage {
    const parts = token.split('.');
    if (parts.length !== 3 || parts.some((part) => !Jws.SEGMENT.test(part))) {
      throw IntegrationError.invalidSignature('malformed token');
    }
    const [encodedHeader = '', inner = '', encodedSignature = ''] = parts;
    const header = Jws.header(encodedHeader);
    const key = keys.find((candidate) => candidate.keyId === header['kid']);
    if (key === undefined) {
      throw IntegrationError.invalidSignature('unknown key');
    }
    if (header['alg'] !== key.algorithm) {
      throw IntegrationError.invalidSignature('unexpected algorithm');
    }
    if ((detachedPayload === null) === (inner === '')) {
      throw IntegrationError.invalidSignature('payload expected in one place');
    }
    const payload =
      detachedPayload === null
        ? Buffer.from(inner, 'base64url')
        : Buffer.from(detachedPayload);
    const input = Buffer.from(
      `${encodedHeader}.${payload.toString('base64url')}`,
    );
    if (!Jws.verifies(key, input, Buffer.from(encodedSignature, 'base64url'))) {
      throw IntegrationError.invalidSignature('signature does not verify');
    }
    return { payload, keyId: key.keyId, header };
  }

  private static signature(key: JwsKey, input: Buffer): Buffer {
    switch (key.algorithm) {
      case JwsAlgorithm.Hs256:
        return createHmac('sha256', key.key).update(input).digest();
      case JwsAlgorithm.Es256:
        return sign('sha256', input, {
          key: key.key,
          dsaEncoding: 'ieee-p1363',
        });
      case JwsAlgorithm.Ps256:
        return sign('sha256', input, {
          key: key.key,
          padding: constants.RSA_PKCS1_PSS_PADDING,
          saltLength: constants.RSA_PSS_SALTLEN_DIGEST,
        });
      case JwsAlgorithm.Rs256:
        return sign('sha256', input, key.key);
    }
  }

  private static verifies(
    key: JwsKey,
    input: Buffer,
    signature: Buffer,
  ): boolean {
    switch (key.algorithm) {
      case JwsAlgorithm.Hs256: {
        const expected = createHmac('sha256', key.key).update(input).digest();
        return (
          expected.length === signature.length &&
          timingSafeEqual(expected, signature)
        );
      }
      case JwsAlgorithm.Es256:
        return verify(
          'sha256',
          input,
          { key: key.key, dsaEncoding: 'ieee-p1363' },
          signature,
        );
      case JwsAlgorithm.Ps256:
        return verify(
          'sha256',
          input,
          {
            key: key.key,
            padding: constants.RSA_PKCS1_PSS_PADDING,
            saltLength: constants.RSA_PSS_SALTLEN_DIGEST,
          },
          signature,
        );
      case JwsAlgorithm.Rs256:
        return verify('sha256', input, key.key, signature);
    }
  }

  private static header(encoded: string): Readonly<Record<string, unknown>> {
    try {
      const value: unknown = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      );
      if (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value)
      ) {
        return value as Record<string, unknown>;
      }
    } catch {
      throw IntegrationError.invalidSignature('malformed header');
    }
    throw IntegrationError.invalidSignature('malformed header');
  }
}
