/** Idempotency key taken by this RPC, with its fencing token. */
export interface ClaimedRpc {
  readonly key: string;
  readonly claimToken: string;
}
