/** Metadata that travels with each attempt. */
export interface CallMeta {
  readonly idempotencyKey: string;
  readonly traceparent?: string;
  readonly tenantId?: string;
  readonly actorId?: string;
  /** Milliseconds left for this attempt when it was sent. */
  readonly timeoutMs: number;
  /**
   * Epoch milliseconds after which the server must not start the
   * work. It is the attempt limit, never later than the caller's
   * `Deadline`. The server derives the idempotency lease from it.
   */
  readonly deadline: number;
  /** Service that made the call, when the server authenticated it by its identity; for audit and traces. */
  readonly callerService?: string;
  /** Aborted when the attempt expires or the caller cancels. */
  readonly signal?: AbortSignal;
}
