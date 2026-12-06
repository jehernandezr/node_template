/** Idempotency key taken by this call, with its fencing token. */
export interface ClaimedCall {
  readonly key: string;
  readonly claimToken: string;
}
