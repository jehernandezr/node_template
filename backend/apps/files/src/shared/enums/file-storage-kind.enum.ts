/** `FileStorage` adapter chosen by `FILES_STORAGE`. */
export enum FileStorageKind {
  /** The region's files bucket, `FILES_BUCKET`. */
  S3 = 's3',
  /** Process memory with links served by this service; `local` only. */
  Memory = 'memory',
}
