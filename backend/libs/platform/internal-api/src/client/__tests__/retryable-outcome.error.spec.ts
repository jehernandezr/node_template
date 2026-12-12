import { RpcOutcome, FailureClassifier } from '@platform/primitives';
import { RetryableOutcomeError } from '../retryable-outcome.error.ts';

describe('RetryableOutcomeError', () => {
  it('is marked as retryable', () => {
    expect(
      new RetryableOutcomeError(RpcOutcome.transientFailure('busy')).retryable,
    ).toBe(true);
  });

  it('inherits the retry hint of a transient failure', () => {
    const error = new RetryableOutcomeError(
      RpcOutcome.transientFailure('busy', { retryAfterMs: 300 }),
    );

    expect(error.retryAfterMs).toBe(300);
  });

  it('has no retry hint for an uncertain outcome', () => {
    const error = new RetryableOutcomeError(RpcOutcome.uncertain('timeout'));

    expect(error.retryAfterMs).toBeNull();
  });

  it('keeps the outcome it wraps', () => {
    const outcome = RpcOutcome.uncertain('timeout');

    expect(new RetryableOutcomeError(outcome).outcome).toBe(outcome);
  });

  it('is classified as transient by the failure classifier', () => {
    const error = new RetryableOutcomeError(
      RpcOutcome.transientFailure('busy'),
    );

    expect(new FailureClassifier().isTransient(error)).toBe(true);
  });
});
