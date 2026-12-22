/** An upload intent nobody completed, deleted by its expiry: what is left to clean in the storage. */
export interface AbandonedUpload {
  /** Storage key of the bytes it may have got. */
  readonly key: string;
  /** Multipart upload to abort, when the file went up in parts. */
  readonly multipartUploadId?: string;
}
