import { FailureKind, PlatformError } from '@platform/kernel';
import { FailureClassifier } from '@platform/primitives';
import { SagaError, SagaErrorCode, sagaErrorCatalog } from '../saga-error.ts';

describe('SagaError', () => {
  it('extends PlatformError and keeps its code', () => {
    const error = new SagaError(SagaErrorCode.NotFound, 'missing');

    expect(error).toBeInstanceOf(PlatformError);
    expect(error).toBeInstanceOf(SagaError);
    expect(error.code).toBe(SagaErrorCode.NotFound);
    expect(error.message).toBe('missing');
  });

  it('is retryable only on contention: ConcurrentModification, LeaseNotAcquired and LeaseLost', () => {
    const retryable = [
      SagaErrorCode.ConcurrentModification,
      SagaErrorCode.LeaseNotAcquired,
      SagaErrorCode.LeaseLost,
    ];
    for (const code of Object.values(SagaErrorCode)) {
      const error = new SagaError(code, 'x');
      expect({ code, retryable: error.retryable }).toEqual({
        code,
        retryable: retryable.includes(code),
      });
    }
  });

  it('classifies contention as transient and the rest as permanent', () => {
    const lost = new SagaError(SagaErrorCode.LeaseLost, 'lost');
    const invalid = new SagaError(SagaErrorCode.InvalidState, 'bad');

    expect(new FailureClassifier().classify(lost)).toBe(FailureKind.Transient);
    expect(new FailureClassifier().classify(invalid)).toBe(
      FailureKind.Permanent,
    );
  });

  it('accepts details without changing the code or the retryability', () => {
    const error = new SagaError(SagaErrorCode.InvalidState, 'bad', {
      details: { sagaId: 'a' },
    });

    expect(error.details).toEqual({ sagaId: 'a' });
    expect(error.retryable).toBe(false);
    expect(SagaErrorCode.InvalidState).toBe(error.code);
  });
});

/** Stable text of each code, which the front and clients already know. */
const EXPECTED_CODES: Record<SagaErrorCode, string> = {
  [SagaErrorCode.NotFound]: 'PLATFORM.SAGA.NOT_FOUND',
  [SagaErrorCode.DuplicateSaga]: 'PLATFORM.SAGA.DUPLICATE_SAGA',
  [SagaErrorCode.UnknownDefinition]: 'PLATFORM.SAGA.UNKNOWN_DEFINITION',
  [SagaErrorCode.InvalidDefinition]: 'PLATFORM.SAGA.INVALID_DEFINITION',
  [SagaErrorCode.InvalidConfiguration]: 'PLATFORM.SAGA.INVALID_CONFIGURATION',
  [SagaErrorCode.InvalidState]: 'PLATFORM.SAGA.INVALID_STATE',
  [SagaErrorCode.MissingCompensation]: 'PLATFORM.SAGA.MISSING_COMPENSATION',
  [SagaErrorCode.ConcurrentModification]:
    'PLATFORM.SAGA.CONCURRENT_MODIFICATION',
  [SagaErrorCode.LeaseNotAcquired]: 'PLATFORM.SAGA.LEASE_NOT_ACQUIRED',
  [SagaErrorCode.LeaseLost]: 'PLATFORM.SAGA.LEASE_LOST',
  [SagaErrorCode.TransientFailure]: 'PLATFORM.SAGA.TRANSIENT_FAILURE',
  [SagaErrorCode.ProtocolViolation]: 'PLATFORM.SAGA.PROTOCOL_VIOLATION',
  [SagaErrorCode.UncertainOutcome]: 'PLATFORM.SAGA.UNCERTAIN_OUTCOME',
  [SagaErrorCode.StateUpdateFailed]: 'PLATFORM.SAGA.STATE_UPDATE_FAILED',
  [SagaErrorCode.InputBuildFailed]: 'PLATFORM.SAGA.INPUT_BUILD_FAILED',
  [SagaErrorCode.IdempotencyKeyConflict]:
    'PLATFORM.SAGA.IDEMPOTENCY_KEY_CONFLICT',
  [SagaErrorCode.DeadlineExceeded]: 'PLATFORM.SAGA.DEADLINE_EXCEEDED',
  [SagaErrorCode.RetriesExhausted]: 'PLATFORM.SAGA.RETRIES_EXHAUSTED',
  [SagaErrorCode.Abandoned]: 'PLATFORM.SAGA.ABANDONED',
  [SagaErrorCode.StepNotRecorded]: 'PLATFORM.SAGA.STEP_NOT_RECORDED',
  [SagaErrorCode.CompensationRequested]: 'PLATFORM.SAGA.COMPENSATION_REQUESTED',
};

describe('sagaErrorCatalog', () => {
  it('has one entry per SagaErrorCode code', () => {
    const codes = sagaErrorCatalog.map((entry) => entry.code);

    expect(codes.sort()).toEqual(Object.values(SagaErrorCode).sort());
  });

  it.each(Object.values(SagaErrorCode))(
    'keeps the stable text of %s',
    (code) => {
      expect(code).toBe(EXPECTED_CODES[code]);
    },
  );

  it('NotFound responds 404 and the contention codes are retryable', () => {
    const byCode = new Map(
      sagaErrorCatalog.map((entry) => [entry.code, entry]),
    );

    expect(byCode.get(SagaErrorCode.NotFound)?.httpStatus).toBe(404);
    expect(byCode.get(SagaErrorCode.LeaseLost)?.retryable).toBe(true);
    expect(byCode.get(SagaErrorCode.InvalidDefinition)?.retryable).toBe(false);
  });
});
