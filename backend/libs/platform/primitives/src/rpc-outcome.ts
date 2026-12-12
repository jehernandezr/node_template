/** Discriminant of `RpcOutcome`. */
export enum RpcOutcomeKind {
  Success = 'success',
  BusinessError = 'business-error',
  ProtocolViolation = 'protocol-violation',
  TransientFailure = 'transient-failure',
  Uncertain = 'uncertain',
}

/** The RPC finished and returned a valid value. */
export interface SuccessOutcome<T> {
  readonly kind: RpcOutcomeKind.Success;
  readonly value: T;
}

/** The RPC finished with a business error declared by the contract. It is final. */
export interface BusinessErrorOutcome {
  readonly kind: RpcOutcomeKind.BusinessError;
  readonly code: string;
  readonly message?: string;
  readonly details?: Readonly<Record<string, unknown>>;
}

/** Broken contract or implementation failure. Never retried or stored. */
export interface ProtocolViolationOutcome {
  readonly kind: RpcOutcomeKind.ProtocolViolation;
  readonly reason: string;
  readonly code?: string;
}

/** The RPC produced no effects and retrying it may work. */
export interface TransientFailureOutcome {
  readonly kind: RpcOutcomeKind.TransientFailure;
  readonly reason: string;
  /** Suggested wait before retrying, in milliseconds. */
  readonly retryAfterMs?: number;
  readonly cause?: unknown;
}

/**
 * It is unknown whether the RPC applied its effects (timeout or cancellation
 * after sending). It is retried only if the RPC is idempotent; otherwise,
 * the state is queried or compensated.
 */
export interface UncertainOutcome {
  readonly kind: RpcOutcomeKind.Uncertain;
  readonly reason: string;
  readonly cause?: unknown;
}

/** Result of an RPC between processes. The caller decides based on `kind`. */
export type RpcOutcome<T> =
  | SuccessOutcome<T>
  | BusinessErrorOutcome
  | ProtocolViolationOutcome
  | TransientFailureOutcome
  | UncertainOutcome;

/** Final result: it no longer changes when the RPC is repeated and can be stored for idempotency. */
export type FinalOutcome<T> = SuccessOutcome<T> | BusinessErrorOutcome;

function success<T>(value: T): SuccessOutcome<T> {
  return { kind: RpcOutcomeKind.Success, value };
}

function businessError(
  code: string,
  options: {
    readonly message?: string;
    readonly details?: Readonly<Record<string, unknown>>;
  } = {},
): BusinessErrorOutcome {
  return { kind: RpcOutcomeKind.BusinessError, code, ...options };
}

function protocolViolation(
  reason: string,
  code?: string,
): ProtocolViolationOutcome {
  return code === undefined
    ? { kind: RpcOutcomeKind.ProtocolViolation, reason }
    : { kind: RpcOutcomeKind.ProtocolViolation, reason, code };
}

function transientFailure(
  reason: string,
  options: { readonly retryAfterMs?: number; readonly cause?: unknown } = {},
): TransientFailureOutcome {
  return { kind: RpcOutcomeKind.TransientFailure, reason, ...options };
}

function uncertain(reason: string, cause?: unknown): UncertainOutcome {
  return cause === undefined
    ? { kind: RpcOutcomeKind.Uncertain, reason }
    : { kind: RpcOutcomeKind.Uncertain, reason, cause };
}

/** Builders of `RpcOutcome`. */
export const RpcOutcome = {
  success,
  businessError,
  protocolViolation,
  transientFailure,
  uncertain,
} as const;

/** Whether the RPC returned a value. */
export function isSuccess<T>(
  outcome: RpcOutcome<T>,
): outcome is SuccessOutcome<T> {
  return outcome.kind === RpcOutcomeKind.Success;
}

/** Whether the result is final (success or business error) and can be stored. */
export function isFinalOutcome<T>(
  outcome: RpcOutcome<T>,
): outcome is FinalOutcome<T> {
  return (
    outcome.kind === RpcOutcomeKind.Success ||
    outcome.kind === RpcOutcomeKind.BusinessError
  );
}
