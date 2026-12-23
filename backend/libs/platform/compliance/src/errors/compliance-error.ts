import { FailureKind, PlatformError } from '@platform/kernel';
import { ComplianceErrorCode } from './compliance-error-code.enum.ts';

/** Error of `@platform/compliance`. Only an unavailable provider is worth retrying. */
export class ComplianceError extends PlatformError {
  override readonly code: ComplianceErrorCode;

  private constructor(
    code: ComplianceErrorCode,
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
   * The subject to screen or verify is malformed.
   * @param reason Which field and why.
   * @returns A permanent error.
   */
  static invalidSubject(reason: string): ComplianceError {
    return new ComplianceError(
      ComplianceErrorCode.InvalidSubject,
      `invalid subject: ${reason}`,
    );
  }

  /**
   * The screening or verification provider timed out, limited the rate or failed on its side.
   * @param reason Status or failure.
   * @returns A transient error.
   */
  static providerUnavailable(reason: string): ComplianceError {
    return new ComplianceError(
      ComplianceErrorCode.ProviderUnavailable,
      `compliance provider unavailable: ${reason}`,
      FailureKind.Transient,
    );
  }

  /**
   * No verification exists with the id.
   * @param verificationId The id asked for.
   * @returns A permanent error.
   */
  static unknownVerification(verificationId: string): ComplianceError {
    return new ComplianceError(
      ComplianceErrorCode.UnknownVerification,
      `unknown identity verification ${verificationId}`,
    );
  }
}
