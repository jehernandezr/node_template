/** What an idempotent route stores on success and replays to a retry with the same key. */
export interface StoredHttpResponse {
  /** Response body after the contract output check. The status is the route's success status. */
  readonly body: unknown;
}
