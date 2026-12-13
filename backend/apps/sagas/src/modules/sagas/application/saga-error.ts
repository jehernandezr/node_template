import { PlatformError, type PlatformErrorOptions } from '@platform/kernel';
import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';

/** Stable error codes of the saga engine. */
export enum SagaErrorCode {
  NotFound = 'PLATFORM.SAGA.NOT_FOUND',
  DuplicateSaga = 'PLATFORM.SAGA.DUPLICATE_SAGA',
  UnknownDefinition = 'PLATFORM.SAGA.UNKNOWN_DEFINITION',
  InvalidDefinition = 'PLATFORM.SAGA.INVALID_DEFINITION',
  InvalidConfiguration = 'PLATFORM.SAGA.INVALID_CONFIGURATION',
  InvalidState = 'PLATFORM.SAGA.INVALID_STATE',
  MissingCompensation = 'PLATFORM.SAGA.MISSING_COMPENSATION',
  ConcurrentModification = 'PLATFORM.SAGA.CONCURRENT_MODIFICATION',
  LeaseNotAcquired = 'PLATFORM.SAGA.LEASE_NOT_ACQUIRED',
  LeaseLost = 'PLATFORM.SAGA.LEASE_LOST',
  TransientFailure = 'PLATFORM.SAGA.TRANSIENT_FAILURE',
  ProtocolViolation = 'PLATFORM.SAGA.PROTOCOL_VIOLATION',
  UncertainOutcome = 'PLATFORM.SAGA.UNCERTAIN_OUTCOME',
  StateUpdateFailed = 'PLATFORM.SAGA.STATE_UPDATE_FAILED',
  InputBuildFailed = 'PLATFORM.SAGA.INPUT_BUILD_FAILED',
  IdempotencyKeyConflict = 'PLATFORM.SAGA.IDEMPOTENCY_KEY_CONFLICT',
  DeadlineExceeded = 'PLATFORM.SAGA.DEADLINE_EXCEEDED',
  RetriesExhausted = 'PLATFORM.SAGA.RETRIES_EXHAUSTED',
  /** The service that owns the saga left it unfinished; the sagas service undoes it from the log. */
  Abandoned = 'PLATFORM.SAGA.ABANDONED',
  /** A forward-only step finished from the log, but the next one was never recorded, so nothing can send it. */
  StepNotRecorded = 'PLATFORM.SAGA.STEP_NOT_RECORDED',
  /** An operator asked to undo a saga that stopped going forward. */
  CompensationRequested = 'PLATFORM.SAGA.COMPENSATION_REQUESTED',
}

/** Codes that indicate another run got in the way: retrying later may work. */
const CONTENTION: ReadonlySet<SagaErrorCode> = new Set([
  SagaErrorCode.ConcurrentModification,
  SagaErrorCode.LeaseNotAcquired,
  SagaErrorCode.LeaseLost,
]);

/**
 * Base error of the saga engine, with a stable `code`. Contention is
 * transient; everything else is permanent, because repeating the same RPC
 * against the same instance gives the same response.
 */
export class SagaError extends PlatformError {
  override readonly code: SagaErrorCode;

  constructor(
    code: SagaErrorCode,
    message: string,
    options: PlatformErrorOptions = {},
  ) {
    super(message, { retryable: CONTENTION.has(code), ...options });
    this.code = code;
  }
}

/**
 * Catalog of the saga engine codes. The codes are internal: the
 * central catalog does not declare them.
 */
export const sagaErrorCatalog = defineErrorCatalog(SagaErrorCode, {
  [SagaErrorCode.NotFound]: ErrorSpecs.internal(
    404,
    false,
    'The saga does not exist.',
  ),
  [SagaErrorCode.DuplicateSaga]: ErrorSpecs.internal(
    409,
    false,
    'A saga with that identifier already exists.',
  ),
  [SagaErrorCode.UnknownDefinition]: ErrorSpecs.internal(
    500,
    false,
    'The saga definition is not registered.',
  ),
  [SagaErrorCode.InvalidDefinition]: ErrorSpecs.internal(
    500,
    false,
    'The saga definition is invalid.',
  ),
  [SagaErrorCode.InvalidConfiguration]: ErrorSpecs.internal(
    500,
    false,
    'The saga orchestrator configuration is invalid.',
  ),
  [SagaErrorCode.InvalidState]: ErrorSpecs.internal(
    409,
    false,
    'The saga is not in a state that allows the action.',
  ),
  [SagaErrorCode.MissingCompensation]: ErrorSpecs.internal(
    500,
    false,
    'A saga step modifies data and does not declare a compensation.',
  ),
  [SagaErrorCode.ConcurrentModification]: ErrorSpecs.internal(
    409,
    true,
    'Another process modified the saga at the same time.',
  ),
  [SagaErrorCode.LeaseNotAcquired]: ErrorSpecs.internal(
    409,
    true,
    'Another process holds the saga turn.',
  ),
  [SagaErrorCode.LeaseLost]: ErrorSpecs.internal(
    409,
    true,
    'The process lost the saga turn during execution.',
  ),
  [SagaErrorCode.TransientFailure]: ErrorSpecs.internal(
    503,
    true,
    'A saga step failed transiently.',
  ),
  [SagaErrorCode.ProtocolViolation]: ErrorSpecs.internal(
    500,
    false,
    'A saga step returned a response outside its contract.',
  ),
  [SagaErrorCode.UncertainOutcome]: ErrorSpecs.internal(
    504,
    true,
    'It is unknown whether a saga step was applied; it is retried with the same key.',
  ),
  [SagaErrorCode.StateUpdateFailed]: ErrorSpecs.internal(
    500,
    true,
    'The saga state could not be saved.',
  ),
  [SagaErrorCode.InputBuildFailed]: ErrorSpecs.internal(
    500,
    false,
    'The input of a saga step could not be built.',
  ),
  [SagaErrorCode.IdempotencyKeyConflict]: ErrorSpecs.internal(
    409,
    false,
    'The idempotency key was already used with another input.',
  ),
  [SagaErrorCode.DeadlineExceeded]: ErrorSpecs.internal(
    504,
    false,
    'The saga exceeded its maximum deadline.',
  ),
  [SagaErrorCode.RetriesExhausted]: ErrorSpecs.internal(
    503,
    false,
    'A step kept failing past its retry limits, so the saga was undone.',
  ),
  [SagaErrorCode.Abandoned]: ErrorSpecs.internal(
    503,
    false,
    'The service that owns the saga left it unfinished, so the sagas service undid it.',
  ),
  [SagaErrorCode.StepNotRecorded]: ErrorSpecs.internal(
    500,
    false,
    'A forward-only step was never recorded, so only the saga owner can send it.',
  ),
  [SagaErrorCode.CompensationRequested]: ErrorSpecs.internal(
    409,
    false,
    'An operator asked to undo the saga.',
  ),
});
