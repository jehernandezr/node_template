/** Lifecycle of a file: the intent waits for the upload, which is then accepted or rejected. */
export enum FileStatus {
  PendingUpload = 'pending_upload',
  Ready = 'ready',
  Rejected = 'rejected',
}
