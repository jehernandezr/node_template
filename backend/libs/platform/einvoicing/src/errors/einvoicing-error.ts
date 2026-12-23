import { FailureKind, PlatformError } from '@platform/kernel';
import { EInvoicingErrorCode } from './einvoicing-error-code.enum.ts';

/** Error of `@platform/einvoicing`. Only an unavailable provider is worth retrying. */
export class EInvoicingError extends PlatformError {
  override readonly code: EInvoicingErrorCode;

  private constructor(
    code: EInvoicingErrorCode,
    message: string,
    failureKind: FailureKind = FailureKind.Permanent,
  ) {
    super(message, {
      failureKind,
      retryable: failureKind !== FailureKind.Permanent,
    });
    this.code = code;
  }

  /**
   * A document breaks a rule checked before sending it.
   * @param number Number of the document.
   * @param reason The rule it breaks.
   * @returns The error.
   */
  static invalidDocument(number: string, reason: string): EInvoicingError {
    return new EInvoicingError(
      EInvoicingErrorCode.InvalidDocument,
      `document ${number}: ${reason}`,
    );
  }

  /**
   * A number was already submitted with other content.
   * @param number Number of the document.
   * @returns The error.
   */
  static documentConflict(number: string): EInvoicingError {
    return new EInvoicingError(
      EInvoicingErrorCode.DocumentConflict,
      `document ${number} was submitted with other content`,
    );
  }

  /**
   * The provider did not take the document.
   * @param reason What the provider answered, or why there was no answer.
   * @returns The error.
   */
  static providerUnavailable(reason: string): EInvoicingError {
    return new EInvoicingError(
      EInvoicingErrorCode.ProviderUnavailable,
      `technology provider unavailable: ${reason}`,
      FailureKind.Transient,
    );
  }
}
