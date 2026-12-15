/** What following a signed link returned. */
export interface LinkResponse {
  /** HTTP status. */
  readonly status: number;
  /** Response bytes. */
  readonly body: Uint8Array;
  /** Response headers in lowercase. */
  readonly headers: Readonly<Record<string, string>>;
}
