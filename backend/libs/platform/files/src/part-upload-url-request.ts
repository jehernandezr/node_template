/** What the link of one part of a multipart upload must match. */
export interface PartUploadUrlRequest {
  /** Id the storage gave the multipart upload. */
  readonly uploadId: string;
  /** Position of the part, from 1. */
  readonly partNumber: number;
  /** Exact size in bytes of the part. */
  readonly size: number;
  /** Lifetime of the link in milliseconds, at most `FileKeys.MAX_URL_TTL_MS`. */
  readonly expiresInMs: number;
}
