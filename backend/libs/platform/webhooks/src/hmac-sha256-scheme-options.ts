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
