/** What the storage holds under a record's key after the client uploaded. */
export interface UploadedObject {
  readonly size: number;
  readonly contentType: string;
}
