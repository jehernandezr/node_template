/** Limits of files. Every text and size in the contract is bounded by one of these values. */
export const FilesLimits = {
  fileNameMax: 255,
  contentTypeMax: 255,
  /** Largest file, in bytes (5 GiB). */
  maxFileBytes: 5_368_709_120,
  /** Largest file one upload link takes, in bytes (100 MiB); a larger one goes up in parts. */
  singleUploadMaxBytes: 104_857_600,
  /** Size of every part of a multipart upload but the last, in bytes (16 MiB). */
  uploadPartBytes: 16_777_216,
  /** Most parts a multipart upload has: the largest file in parts of `uploadPartBytes`. */
  maxUploadParts: 320,
  /** Lifetime of an upload link, in seconds. */
  uploadLinkSeconds: 900,
  /** Lifetime of a download link, in seconds. */
  downloadLinkSeconds: 300,
  /** Longest retention an upload intent may give, in days. */
  retentionMaxDays: 3650,
  /** Largest document another service stores through `files.documents.store.v1`, in bytes (128 KiB). */
  documentMaxBytes: 131_072,
  /** Longest lock a stored document may get, in days. */
  lockMaxDays: 3650,
  /** Longest object key the storage reports, in characters. */
  storageKeyMax: 1024,
} as const;

/**
 * Years a document of each `RecordClass` stays under its compliance lock, counted from when it is stored. The keys are
 * the members of `RecordClass` in camelCase. In Colombia books and papers of commerce are kept ten years (Law 962 of
 * 2005, article 28) and tax proofs for the term the return becomes final (Tax Statute, article 632), at most six years.
 */
export const RecordRetentionYears = {
  accountingBook: 10,
  accountingSupport: 10,
  taxRecord: 6,
  agreementEvidence: 10,
} as const;
