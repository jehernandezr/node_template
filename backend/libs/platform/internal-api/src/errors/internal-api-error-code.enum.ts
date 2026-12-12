/** Error codes that `@platform/internal-api` emits. */
export enum InternalApiErrorCode {
  InvalidOutput = 'PLATFORM.INTERNAL_API.INVALID_OUTPUT',
  UnknownCall = 'PLATFORM.INTERNAL_API.UNKNOWN_CALL',
  DuplicateCall = 'PLATFORM.INTERNAL_API.DUPLICATE_CALL',
  MissingCompensation = 'PLATFORM.INTERNAL_API.MISSING_COMPENSATION',
  MissingHandler = 'PLATFORM.INTERNAL_API.MISSING_HANDLER',
  NonJsonSafeSchema = 'PLATFORM.INTERNAL_API.NON_JSON_SAFE_SCHEMA',
  /** The value received as an RPC is not a `defineRpc` descriptor. */
  InvalidCall = 'PLATFORM.INTERNAL_API.INVALID_CALL',
  /** Idempotency key or tenant missing, empty or too long. */
  InvalidIdempotencyKey = 'PLATFORM.INTERNAL_API.INVALID_IDEMPOTENCY_KEY',
  /** The step compensation already ran: a late send of the step does not apply its effect. */
  StepCompensated = 'PLATFORM.INTERNAL_API.STEP_COMPENSATED',
  /** The same key was reused with a different input. */
  IdempotencyKeyReuse = 'PLATFORM.INTERNAL_API.IDEMPOTENCY_KEY_REUSE',
  /** The serialized input or output exceeds the limit. */
  PayloadTooLarge = 'PLATFORM.INTERNAL_API.PAYLOAD_TOO_LARGE',
  /** A handler returned something that is not an `RpcOutcome`. */
  InvalidHandlerResult = 'PLATFORM.INTERNAL_API.INVALID_HANDLER_RESULT',
  /** An RPC can take longer than the registry allows per call, retries included. */
  CallBudgetExceeded = 'PLATFORM.INTERNAL_API.CALL_BUDGET_EXCEEDED',
  /** The RPC signature is missing, does not match or is outside the time window. */
  Unauthenticated = 'PLATFORM.INTERNAL_API.UNAUTHENTICATED',
  /** The body or the headers of the RPC do not have the protocol shape. */
  InvalidRequest = 'PLATFORM.INTERNAL_API.INVALID_REQUEST',
  /** The transport or signing options are not valid. */
  InvalidConfiguration = 'PLATFORM.INTERNAL_API.INVALID_CONFIGURATION',
  /** No base URL is configured for the service that owns the RPC. */
  UnknownService = 'PLATFORM.INTERNAL_API.UNKNOWN_SERVICE',
}
