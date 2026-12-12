/** What the error translator needs to know about the RPC that failed. */
export interface RpcErrorContext {
  /** Whether any attempt was sent. */
  readonly started: boolean;
  /** Caller's cancellation signal. */
  readonly signal?: AbortSignal;
}
