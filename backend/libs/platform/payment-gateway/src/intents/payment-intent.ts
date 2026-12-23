import type { IntentStatus } from './intent-status.enum.ts';
import type { PaymentMethod } from './payment-method.ts';
import type { PaymentMethodType } from './payment-method-type.enum.ts';

/** Tokens of the gateway's terms the customer explicitly accepted, when the gateway asks for them. */
export interface CustomerAcceptance {
  readonly termsToken: string;
  readonly personalDataToken: string;
}

/**
 * A payment to create. `reference` is the caller's idempotency key: the same reference with the same amount and method
 * returns the same payment. With `captureLater` a card is only authorized until `capture`.
 */
export interface IntentRequest {
  readonly reference: string;
  readonly amountMinor: number;
  readonly currency: string;
  readonly customerEmail: string;
  readonly method: PaymentMethod;
  readonly redirectUrl: string | null;
  readonly captureLater: boolean;
  readonly acceptance: CustomerAcceptance | null;
}

/** A payment as the gateway reports it. `actionUrl` is where the customer completes it (bank, wallet), if anywhere. */
export interface PaymentIntent {
  readonly id: string;
  readonly reference: string;
  readonly amountMinor: number;
  readonly capturedMinor: number;
  readonly refundedMinor: number;
  readonly currency: string;
  readonly methodType: PaymentMethodType;
  readonly status: IntentStatus;
  readonly statusMessage: string | null;
  readonly actionUrl: string | null;
}

/** A notification as it reached the service's webhook: headers in lower case and the untouched body. */
export interface RawNotification {
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/** A verified notification: the payment as the gateway reports it at `sentAt`. */
export interface GatewayNotification {
  readonly intent: PaymentIntent;
  readonly sentAt: Date;
}
