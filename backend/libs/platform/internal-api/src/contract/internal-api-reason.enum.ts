/** Reasons the internal API puts in results that are not a success. */
export enum InternalApiReason {
  InvalidInput = 'invalid-input',
  InvalidOutput = 'invalid-output',
  UnknownCall = 'unknown-call',
  UndeclaredError = 'undeclared-error',
  IdempotencyKeyReuse = 'idempotency-key-reuse',
  InvalidIdempotencyKey = 'invalid-idempotency-key',
  PayloadTooLarge = 'payload-too-large',
  InvalidHandlerResult = 'invalid-handler-result',
  DeadlineExceeded = 'deadline-exceeded',
  InProgress = 'in-progress',
  Timeout = 'timeout',
  Cancelled = 'cancelled',
  StaleClaim = 'stale-claim',
  /** The unit of work failed to commit: the effects may or may not be stored. */
  CommitFailed = 'commit-failed',
  /** The server rejected the RPC signature. */
  Unauthenticated = 'unauthenticated',
  /** The HTTP response does not have the protocol shape. */
  InvalidResponse = 'invalid-response',
  /** The server responded with an HTTP status the protocol does not allow. */
  UnexpectedStatus = 'unexpected-status',
  /** The server rejected the envelope or the metadata of a direct function invocation. */
  InvalidRequest = 'invalid-request',
  /** The function failed while it ran the RPC: it may or may not have applied its effects. */
  FunctionFailed = 'function-failed',
  /** The platform refused to run the function, for example by throttling: the RPC did not start. */
  FunctionRejected = 'function-rejected',
}
