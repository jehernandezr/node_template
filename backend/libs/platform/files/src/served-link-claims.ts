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
  /** `Content-Disposition` of a download. */
  readonly contentDisposition?: string;
}
