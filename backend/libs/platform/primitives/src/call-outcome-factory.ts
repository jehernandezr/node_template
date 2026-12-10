import { DomainError, FailureKind } from '@platform/kernel';
import { CallOutcome } from './call-outcome.ts';
import type { FailureClassifier } from './failure/failure-classifier.ts';

/**
 * Converts a thrown value into a `CallOutcome`. Receives the classifier so
 * that each adapter adds its failure rules without touching this calculation:
 * - `DomainError` → `business-error` with its code, message and details; if it is
 *   `retryable`, `transient-failure` (not final, releases the idempotency claim).
 * - `Transient` → `transient-failure`.
 * - `Timeout` and `Cancelled` → `uncertain`.
 * - `ProtocolViolation` and the rest of `Permanent` → `protocol-violation`.
 */
export class CallOutcomeFactory {
  constructor(private readonly classifier: FailureClassifier) {}

  /**
   * Turns a thrown error into a call outcome: business, transient, uncertain or protocol violation.
   * @param error Error of the call.
   * @returns The outcome.
   */
  fromError(error: unknown): CallOutcome<never> {
    if (error instanceof DomainError) {
      return CallOutcomeFactory.fromDomainError(error);
    }
    const reason = CallOutcomeFactory.reasonOf(error);
    switch (this.classifier.classify(error)) {
      case FailureKind.Transient:
        return CallOutcome.transientFailure(reason, { cause: error });
      case FailureKind.Timeout:
      case FailureKind.Cancelled:
        return CallOutcome.uncertain(reason, error);
      case FailureKind.ProtocolViolation:
      case FailureKind.Permanent: {
        const code = CallOutcomeFactory.textCodeOf(error);
        return code === null
          ? CallOutcome.protocolViolation(reason)
          : CallOutcome.protocolViolation(reason, code);
      }
    }
  }

  /**
   * A retryable conflict is not a final result: it is not stored for idempotency.
   */
  private static fromDomainError(error: DomainError): CallOutcome<never> {
    if (error.retryable) {
      return CallOutcome.transientFailure(error.code, { cause: error });
    }
    return CallOutcome.businessError(error.code, {
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    });
  }

  /** Readable reason without copying the error message, which may carry input data. */
  private static reasonOf(error: unknown): string {
    const code = CallOutcomeFactory.textCodeOf(error);
    if (code !== null && code !== '') {
      return code;
    }
    const name = CallOutcomeFactory.propertyOf(error, 'name');
    return typeof name === 'string' && name !== '' ? name : typeof error;
  }

  private static textCodeOf(error: unknown): string | null {
    const code = CallOutcomeFactory.propertyOf(error, 'code');
    return typeof code === 'string' ? code : null;
  }

  private static propertyOf(error: unknown, key: 'code' | 'name'): unknown {
    return typeof error === 'object' && error !== null
      ? (error as Record<string, unknown>)[key]
      : undefined;
  }
}
