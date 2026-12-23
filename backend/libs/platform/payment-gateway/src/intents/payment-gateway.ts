import type {
  GatewayNotification,
  IntentRequest,
  PaymentIntent,
  RawNotification,
} from './payment-intent.ts';

/**
 * Port to a gateway that takes payments from end customers. Most methods settle later: a payment starts `Pending` and
 * the gateway's notifications, read with `verify`, or `find` tell how it ended.
 */
export abstract class PaymentGateway {
  /**
   * Creates a payment, or returns the one created before with the same reference.
   * @param request The payment.
   * @returns The payment; a decline is a status, not an error.
   * @throws PaymentGatewayError `INVALID_REQUEST`, `DUPLICATE_REFERENCE`, `UNSUPPORTED` or `GATEWAY_UNAVAILABLE`.
   */
  abstract create(request: IntentRequest): Promise<PaymentIntent>;

  /**
   * Reads a payment as the gateway has it now.
   * @param intentId Id the gateway gave it.
   * @returns The payment.
   * @throws PaymentGatewayError `UNKNOWN_INTENT` when it has no such payment.
   */
  abstract find(intentId: string): Promise<PaymentIntent>;

  /**
   * Captures an authorized payment, wholly or in part; the rest is released.
   * @param intentId The payment.
   * @param amountMinor Amount to capture, at most the authorized one.
   * @returns The approved payment.
   * @throws PaymentGatewayError `INVALID_TRANSITION` unless it is authorized, or `UNSUPPORTED`.
   */
  abstract capture(
    intentId: string,
    amountMinor: number,
  ): Promise<PaymentIntent>;

  /**
   * Cancels an authorized payment, or a card payment the same day it was approved.
   * @param intentId The payment.
   * @returns The voided payment.
   * @throws PaymentGatewayError `INVALID_TRANSITION` when it can no longer be voided.
   */
  abstract void(intentId: string): Promise<PaymentIntent>;

  /**
   * Returns part or all of an approved payment. The same refund reference is applied once.
   * @param intentId The payment.
   * @param amountMinor Amount to return, at most what is still refundable.
   * @param reference Idempotency key of this refund.
   * @returns The payment with its refunded total.
   * @throws PaymentGatewayError `INVALID_TRANSITION` or `UNSUPPORTED`.
   */
  abstract refund(
    intentId: string,
    amountMinor: number,
    reference: string,
  ): Promise<PaymentIntent>;

  /**
   * Checks a notification's checksum and reads the payment it reports.
   * @param notification Headers and raw body as received.
   * @returns The payment it reports.
   * @throws PaymentGatewayError `INVALID_NOTIFICATION`.
   */
  abstract verify(notification: RawNotification): GatewayNotification;
}
