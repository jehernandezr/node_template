/** What the storage holds under a record's key after the client uploaded. */
export interface UploadedObject {
  readonly size: number;
  readonly contentType: string;
  /** Base64 SHA-256 the storage checked, if the upload carried one. */
  readonly sha256?: string;
}
