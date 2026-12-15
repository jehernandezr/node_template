/** What a direct upload must match: the storage rejects another type or size. */
export interface UploadUrlRequest {
  /** Media type the client must send in `Content-Type`. */
  readonly contentType: string;
  /** Exact size in bytes the client must send. */
  readonly size: number;
  /** Lifetime of the link in milliseconds, at most `FileKeys.MAX_URL_TTL_MS`. */
  readonly expiresInMs: number;
}
