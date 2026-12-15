/** A link that grants one operation on one object until it expires. */
export interface SignedUrl {
  /** Absolute URL. */
  readonly url: string;
  /** HTTP method the link accepts. */
  readonly method: 'GET' | 'PUT';
  /** Headers the client must send exactly as given. */
  readonly headers: Readonly<Record<string, string>>;
  /** When the link stops working. */
  readonly expiresAt: Date;
}
