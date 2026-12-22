import { FailureKind, PlatformError } from '@platform/kernel';
import { ReconciliationErrorCode } from './reconciliation-error-code.enum.ts';

/** Error of `@platform/reconciliation`. None is fixed by retrying. */
export class ReconciliationError extends PlatformError {
  override readonly code: ReconciliationErrorCode;

  private constructor(code: ReconciliationErrorCode, message: string) {
    super(message, { failureKind: FailureKind.Permanent });
    this.code = code;
  }

  /**
   * A many-to-one rule has neither `sameReference` nor `sameCounterparty`.
   * @param ruleId Rule at fault.
   * @returns The error.
   */
  static groupingWithoutKey(ruleId: string): ReconciliationError {
    return new ReconciliationError(
      ReconciliationErrorCode.GroupingWithoutKey,
      `rule ${ruleId} groups movements without a reference or counterparty`,
    );
  }

  /**
   * Two movements of one side share an id.
   * @param movementId Repeated id.
   * @returns The error.
   */
  static duplicateMovement(movementId: string): ReconciliationError {
    return new ReconciliationError(
      ReconciliationErrorCode.DuplicateMovement,
      `movement ${movementId} appears twice on one side`,
    );
  }
}
