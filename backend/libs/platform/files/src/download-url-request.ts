/** Options of a download link. */
export interface DownloadUrlRequest {
  /** Lifetime of the link in milliseconds, at most `FileKeys.MAX_URL_TTL_MS`. */
  readonly expiresInMs: number;
  /** File name the browser saves the download as; inline when absent. */
  readonly downloadName?: string;
}
