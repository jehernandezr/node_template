import { FailureKind, PlatformError } from '@platform/kernel';
import { IntegrationErrorCode } from './integration-error-code.enum.ts';

/** Error of `@platform/integrations`. Only a partner timeout is worth retrying. */
export class IntegrationError extends PlatformError {
  override readonly code: IntegrationErrorCode;

  private constructor(
    code: IntegrationErrorCode,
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
   * A message carries no valid signature.
   * @param reason Why it was refused.
   * @returns The error.
   */
  static invalidSignature(reason: string): IntegrationError {
    return new IntegrationError(
      IntegrationErrorCode.InvalidSignature,
      `invalid signature: ${reason}`,
    );
  }

  /**
   * A line does not follow its layout.
   * @param line Number of the line, from 1.
   * @param reason What is wrong with it.
   * @returns The error.
   */
  static malformedRecord(line: number, reason: string): IntegrationError {
    return new IntegrationError(
      IntegrationErrorCode.MalformedRecord,
      `line ${line}: ${reason}`,
    );
  }

  /**
   * A value does not fit its field.
   * @param field Name of the field.
   * @param reason Why it does not fit.
   * @returns The error.
   */
  static fieldOverflow(field: string, reason: string): IntegrationError {
    return new IntegrationError(
      IntegrationErrorCode.FieldOverflow,
      `field ${field}: ${reason}`,
    );
  }

  /**
   * A path leaves the root of the exchange.
   * @param path Path asked for.
   * @returns The error.
   */
  static pathOutsideRoot(path: string): IntegrationError {
    return new IntegrationError(
      IntegrationErrorCode.PathOutsideRoot,
      `${path} leaves the exchange root`,
    );
  }

  /**
   * The exchange has no file at a path.
   * @param path Path asked for.
   * @returns The error.
   */
  static fileNotFound(path: string): IntegrationError {
    return new IntegrationError(
      IntegrationErrorCode.FileNotFound,
      `no file at ${path}`,
    );
  }

  /**
   * A partner did not answer in time.
   * @param partner Host of the partner.
   * @param timeoutMs Time allowed.
   * @returns The error.
   */
  static partnerTimeout(partner: string, timeoutMs: number): IntegrationError {
    return new IntegrationError(
      IntegrationErrorCode.PartnerTimeout,
      `${partner} did not answer within ${timeoutMs} ms`,
      FailureKind.Timeout,
    );
  }
}
