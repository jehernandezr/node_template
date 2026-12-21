/** Limits of files. Every text and size in the contract is bounded by one of these values. */
export const FilesLimits = {
  fileNameMax: 255,
  contentTypeMax: 255,
  /** Largest file one upload link accepts, in bytes (100 MiB). */
  maxFileBytes: 104_857_600,
  /** Lifetime of an upload link, in seconds. */
  uploadLinkSeconds: 900,
  /** Lifetime of a download link, in seconds. */
  downloadLinkSeconds: 300,
  /** Longest retention an upload intent may give, in days. */
  retentionMaxDays: 3650,
} as const;
