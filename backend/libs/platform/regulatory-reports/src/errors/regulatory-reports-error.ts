import { FailureKind, PlatformError } from '@platform/kernel';
import { RegulatoryReportsErrorCode } from './regulatory-reports-error-code.enum.ts';

/** Error of `@platform/regulatory-reports`. None is worth retrying as is: the data or the submission is fixed first. */
export class RegulatoryReportsError extends PlatformError {
  override readonly code: RegulatoryReportsErrorCode;

  private constructor(code: RegulatoryReportsErrorCode, message: string) {
    super(message, { failureKind: FailureKind.Permanent, retryable: false });
    this.code = code;
  }

  /**
   * A row breaks the definition of the format.
   * @param row Position of the row, from 1.
   * @param reason Which field and why.
   * @returns The error.
   */
  static invalidRow(row: number, reason: string): RegulatoryReportsError {
    return new RegulatoryReportsError(
      RegulatoryReportsErrorCode.InvalidRow,
      `row ${row}: ${reason}`,
    );
  }

  /**
   * No version of a format covers a year.
   * @param format The format, such as `1001`.
   * @param year The reported year.
   * @returns The error.
   */
  static noVersion(format: string, year: number): RegulatoryReportsError {
    return new RegulatoryReportsError(
      RegulatoryReportsErrorCode.NoVersion,
      `no version of format ${format} covers ${year}`,
    );
  }

  /**
   * The submission data is out of range.
   * @param reason Which field and why.
   * @returns The error.
   */
  static invalidSubmission(reason: string): RegulatoryReportsError {
    return new RegulatoryReportsError(
      RegulatoryReportsErrorCode.InvalidSubmission,
      `invalid submission: ${reason}`,
    );
  }
}
