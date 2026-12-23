import { FailureKind, PlatformError } from '@platform/kernel';
import { PaymentGatewayErrorCode } from './payment-gateway-error-code.enum.ts';

/** Error of `@platform/payment-gateway`. Only an unavailable gateway is worth retrying. */
export class PaymentGatewayError extends PlatformError {
  override readonly code: PaymentGatewayErrorCode;

  private constructor(
    code: PaymentGatewayErrorCode,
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
   * The request lacks or breaks a field.
   * @param reason Which field and why.
   * @returns The error.
   */
  static invalidRequest(reason: string): PaymentGatewayError {
    return new PaymentGatewayError(
      PaymentGatewayErrorCode.InvalidRequest,
      `invalid payment request: ${reason}`,
    );
  }

  /**
   * A reference was used with other content.
   * @param reference The reference.
   * @returns The error.
   */
  static duplicateReference(reference: string): PaymentGatewayError {
    return new PaymentGatewayError(
      PaymentGatewayErrorCode.DuplicateReference,
      `reference ${reference} was used for another payment`,
    );
  }

  /**
   * No payment has the id.
   * @param intentId The id.
   * @returns The error.
   */
  static unknownIntent(intentId: string): PaymentGatewayError {
    return new PaymentGatewayError(
      PaymentGatewayErrorCode.UnknownIntent,
      `no payment ${intentId}`,
    );
  }

  /**
   * The payment's state does not allow the operation.
   * @param intentId The payment.
   * @param operation What was asked.
   * @param status Its state.
   * @returns The error.
   */
  static invalidTransition(
    intentId: string,
    operation: string,
    status: string,
  ): PaymentGatewayError {
    return new PaymentGatewayError(
      PaymentGatewayErrorCode.InvalidTransition,
      `cannot ${operation} payment ${intentId} in status ${status}`,
    );
  }

  /**
   * The gateway lacks the operation or method.
   * @param gateway Name of the gateway.
   * @param what The operation or method.
   * @returns The error.
   */
  static unsupported(gateway: string, what: string): PaymentGatewayError {
    return new PaymentGatewayError(
      PaymentGatewayErrorCode.Unsupported,
      `${gateway} does not support ${what}`,
    );
  }

  /**
   * A notification fails its checksum or shape.
   * @param reason Why it was refused.
   * @returns The error.
   */
  static invalidNotification(reason: string): PaymentGatewayError {
    return new PaymentGatewayError(
      PaymentGatewayErrorCode.InvalidNotification,
      `invalid gateway notification: ${reason}`,
    );
  }

  /**
   * The gateway did not answer or failed.
   * @param reason Status or failure.
   * @returns The error.
   */
  static gatewayUnavailable(reason: string): PaymentGatewayError {
    return new PaymentGatewayError(
      PaymentGatewayErrorCode.GatewayUnavailable,
      `payment gateway unavailable: ${reason}`,
      FailureKind.Transient,
    );
  }
}
