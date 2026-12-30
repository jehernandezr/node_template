/** State of an idempotency key when requesting the claim. */
export enum ClaimState {
  /** This attempt owns the key until `leaseUntil` and must complete or release it. */
  Acquired = 'acquired',
  /** Another attempt owns it and its lease is still valid. */
  InProgress = 'in-progress',
  /** The operation already finished; the stored result is returned. */
  Completed = 'completed',
}

export interface AcquiredClaim {
  readonly state: ClaimState.Acquired;
  /** Fencing token. `complete` and `release` only accept it while it is the current one. */
  readonly claimToken: string;
  /** Epoch milliseconds until which nobody else can take the key. */
  readonly leaseUntil: number;
  /** Hash stored with the first claim; it is compared with the one of this attempt. */
  readonly fingerprint: string;
  /** `true` if the key was taken because the previous lease expired. */
  readonly takeover: boolean;
}

export interface InProgressClaim {
  readonly state: ClaimState.InProgress;
  readonly leaseUntil: number;
  readonly fingerprint: string;
}

export interface CompletedClaim<R> {
  readonly state: ClaimState.Completed;
  readonly result: R;
  readonly fingerprint: string;
}

/** Result of `IdempotencyStore.claim`. */
export type ClaimResult<R> =
  AcquiredClaim | InProgressClaim | CompletedClaim<R>;

/** Limit of an operation. `Deadline` from `@platform/primitives` satisfies it. */
export interface ClaimDeadline {
  /** Limit instant in epoch milliseconds. */
  readonly atMs: number;
}

export interface ClaimRequest {
  /**
   * Hash of the input, for example `CanonicalJson.digest(input)`. It is stored
   * with the first claim; if a later attempt brings a different one, the caller rejects it.
   */
  readonly fingerprint: string;
  /** Limit of the operation. The lease lasts until the limit plus `leaseMarginMs`. */
  readonly deadline: ClaimDeadline;
  /** Margin over the limit. Defaults to 5 000 ms. */
  readonly leaseMarginMs?: number;
  /**
   * Minimum lease duration from now. Messaging uses it so the lease
   * is never shorter than the queue visibility timeout.
   */
  readonly minLeaseMs?: number;
  /**
   * Tenant whose data the key protects. The store saves it next to the key so that moving the tenant to
   * another shard takes its keys along and a retry after the move does not repeat the effects on the target.
   */
  readonly tenantId?: string;
}

/**
 * Three-state idempotency port with fencing.
 * - `claim` is atomic per key. An expired lease can be taken by another attempt,
 *   which receives a new token and invalidates the previous one.
 * - `complete` stores the final result and only accepts it from the current token.
 *   In production it is written in the same unit of work as the effects.
 * - `release` deletes an in-progress claim (to allow another attempt) and also
 *   requires the current token.
 * `complete` and `release` reject a stale token with an expired claim error.
 */
export abstract class IdempotencyStore<R = unknown> {
  /**
   * Claims a key: acquires it, finds its stored result or sees it in progress.
   * @param key Idempotency key.
   * @param request Fingerprint, deadline and lease.
   * @returns The claim result.
   */
  abstract claim(key: string, request: ClaimRequest): Promise<ClaimResult<R>>;

  /**
   * Stores the result of a claim that still belongs to the token.
   * @param key Idempotency key.
   * @param claimToken Token of the claim.
   * @param result Result to store.
   */
  abstract complete(key: string, claimToken: string, result: R): Promise<void>;

  /**
   * Releases a claim of the token so the key can be claimed again.
   * @param key Idempotency key.
   * @param claimToken Token of the claim.
   */
  abstract release(key: string, claimToken: string): Promise<void>;
}
