import type { ServedLinkPurpose } from './served-link-purpose.enum.ts';

/** What a served link grants, signed into its token. */
export interface ServedLinkClaims {
  /** Operation granted. */
  readonly purpose: ServedLinkPurpose;
  /** Storage key. */
  readonly key: string;
  /** Expiry as epoch milliseconds. */
  readonly expiresAtMs: number;
  /** Media type an upload must send, or the download is served with. */
  readonly contentType?: string;
  /** Exact size an upload must send. */
  readonly size?: number;
  /** Base64 SHA-256 an upload's bytes must have. */
  readonly sha256?: string;
  /** Multipart upload a part link writes into. */
  readonly uploadId?: string;
  /** Position of the part a part link writes. */
  readonly partNumber?: number;
  /** `Content-Disposition` of a download. */
  readonly contentDisposition?: string;
}
