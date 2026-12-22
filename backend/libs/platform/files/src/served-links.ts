import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Clock } from '@platform/kernel';
import type { ServedLinkClaims } from './served-link-claims.ts';
import { ServedLinkPurpose } from './served-link-purpose.enum.ts';
import type { SignedUrl } from './signed-url.ts';

/**
 * Signed links to the `files` service itself, for a storage without presigned
 * URLs (memory, local disk). The token carries the claims and an HMAC-SHA256
 * over them, so the service that receives the request checks the purpose, key,
 * expiry, type and size before it touches the storage. For the client the flow
 * is the same as with S3.
 */
export class ServedLinks {
  /** Path under the base URL that serves the links; the token goes in `?token=`. */
  static readonly PATH = '/v1/files/links';

  /** Shortest secret accepted, in characters. */
  static readonly MIN_SECRET_LENGTH = 32;

  /** Header with the base64 SHA-256 an upload carries, the same one S3 reads. */
  static readonly CHECKSUM_HEADER = 'x-amz-checksum-sha256';

  constructor(
    private readonly secret: string,
    private readonly baseUrl: string,
    private readonly clock: Clock,
  ) {
    if (secret.length < ServedLinks.MIN_SECRET_LENGTH) {
      throw new Error('ServedLinks needs a secret of at least 32 characters');
    }
  }

  /**
   * Signs claims into a link.
   * @param claims What the link grants.
   * @returns The link with the method and headers of its purpose.
   */
  sign(claims: ServedLinkClaims): SignedUrl {
    const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
    const token = `${payload}.${this.mac(payload)}`;
    const url = new URL(ServedLinks.PATH, this.baseUrl);
    url.searchParams.set('token', token);
    const upload = claims.purpose !== ServedLinkPurpose.Download;
    return {
      url: url.toString(),
      method: upload ? 'PUT' : 'GET',
      headers: upload ? ServedLinks.uploadHeaders(claims) : {},
      expiresAt: new Date(claims.expiresAtMs),
    };
  }

  /**
   * Reads the claims of a token if its signature is valid and it has not expired.
   * @param token Value of the `token` query parameter.
   * @returns The claims, or `null` for a forged, malformed or expired token.
   */
  verify(token: string): ServedLinkClaims | null {
    const [payload, mac, extra] = token.split('.');
    if (payload === undefined || mac === undefined || extra !== undefined) {
      return null;
    }
    const expected = Buffer.from(this.mac(payload));
    const given = Buffer.from(mac);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
      return null;
    }
    let claims: ServedLinkClaims;
    try {
      claims = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf8'),
      ) as ServedLinkClaims;
    } catch {
      return null;
    }
    return claims.expiresAtMs > this.clock.now().getTime() ? claims : null;
  }

  private static uploadHeaders(
    claims: ServedLinkClaims,
  ): Record<string, string> {
    return {
      ...(claims.contentType === undefined
        ? {}
        : { 'content-type': claims.contentType }),
      ...(claims.sha256 === undefined
        ? {}
        : { [ServedLinks.CHECKSUM_HEADER]: claims.sha256 }),
    };
  }

  private mac(payload: string): string {
    return createHmac('sha256', this.secret)
      .update(payload)
      .digest('base64url');
  }
}
