/** What the storage knows about a stored object without reading it. */
export interface StoredFileHead {
  /** Storage key. */
  readonly key: string;
  /** Size in bytes. */
  readonly size: number;
  /** Media type given when the object was written. */
  readonly contentType: string;
}
