/**
 * Lifecycle of a file: the intent waits for the upload; an upload of the declared size and type waits for its
 * malware scan, and is then accepted or rejected.
 */
export enum FileStatus {
  PendingUpload = 'pending_upload',
  Scanning = 'scanning',
  Ready = 'ready',
  Rejected = 'rejected',
}

/** Why a file was rejected. */
export enum FileRejection {
  /** The upload does not have the declared size, type or checksum. */
  Mismatch = 'mismatch',
  /** The malware scan found a threat, or could not check the bytes. */
  Malware = 'malware',
}
