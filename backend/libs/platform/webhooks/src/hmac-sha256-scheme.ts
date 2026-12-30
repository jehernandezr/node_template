import type { SignatureCheck } from './signature-check.ts';
import { SignatureDigests } from './signature-digests.ts';
import { SignatureScheme } from './signature-scheme.ts';
import type { SignedRequest } from './signed-request.ts';

/** Headers and encoding of an HMAC-SHA256 sender. */
export interface HmacSha256SchemeOptions {
  /** Lowercase header that carries the signature, such as `x-signature`. */
  readonly signatureHeader: string;
  /** Text before the digest in that header, such as `sha256=`. */
  readonly prefix?: string;
  /** Encoding of the digest. */
  readonly encoding: 'hex' | 'base64';
  /** Lowercase header with the signing time in Unix seconds; when set, the signed content is `<timestamp>.<body>`. */
  readonly timestampHeader?: string;
  /** Lowercase header with the message id; without it the signature itself identifies the message. */
  readonly idHeader?: string;
}

/**
 * A sender that signs the raw body, or `<timestamp>.<body>`, with HMAC-SHA256 and one shared secret, as most
 * payment gateways and providers do. The secret is used as its UTF-8 bytes.
 */
export class HmacSha256Scheme extends SignatureScheme {
  constructor(private readonly options: HmacSha256SchemeOptions) {
    super();
  }

  override verify(
    request: SignedRequest,
    secrets: readonly string[],
  ): SignatureCheck | null {
    const signature = SignatureScheme.header(
      request,
      this.options.signatureHeader,
    );
    const prefix = this.options.prefix ?? '';
    if (signature === null || !signature.startsWith(prefix)) return null;
    const received = Buffer.from(
      signature.slice(prefix.length),
      this.options.encoding,
    );
    const timestamp =
      this.options.timestampHeader === undefined
        ? null
        : SignatureScheme.header(request, this.options.timestampHeader);
    if (this.options.timestampHeader !== undefined && timestamp === null)
      return null;
    const signedAt =
      timestamp === null ? null : SignatureScheme.unixSeconds(timestamp);
    if (timestamp !== null && signedAt === null) return null;
    const content =
      timestamp === null ? [request.body] : [`${timestamp}.`, request.body];
    const matches = secrets.some((secret) =>
      SignatureDigests.equal(
        SignatureDigests.hmacSha256(Buffer.from(secret, 'utf8'), content),
        received,
      ),
    );
    if (!matches) return null;
    const id =
      this.options.idHeader === undefined
        ? null
        : SignatureScheme.header(request, this.options.idHeader);
    return { messageId: id ?? signature, signedAt };
  }
}
