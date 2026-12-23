import { PaymentGatewayError } from '../errors/payment-gateway-error.ts';
import type { IntentRequest } from './payment-intent.ts';
import { PaymentMethodType } from './payment-method-type.enum.ts';

const CURRENCY = /^[A-Z]{3}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE = /^3[0-9]{9}$/;
const MAX_REFERENCE = 255;
const MAX_DESCRIPTION = 64;

/** Rules of a payment request that hold for every gateway. */
export class IntentRequests {
  /**
   * Checks the request: a reference of up to 255 characters, a positive whole amount, a currency code, an email, a
   * 10-digit mobile phone for Nequi, 1 to 36 card installments, descriptions of up to 64 characters and a later
   * capture only for cards.
   * @param request The request.
   * @throws PaymentGatewayError `INVALID_REQUEST` naming the first rule it breaks.
   */
  static check(request: IntentRequest): void {
    const fail = (reason: string): never => {
      throw PaymentGatewayError.invalidRequest(reason);
    };
    if (
      request.reference.length === 0 ||
      request.reference.length > MAX_REFERENCE
    ) {
      fail('reference must have 1 to 255 characters');
    }
    if (
      !Number.isSafeInteger(request.amountMinor) ||
      request.amountMinor <= 0
    ) {
      fail('amount must be a positive whole number of minor units');
    }
    if (!CURRENCY.test(request.currency)) {
      fail('currency must be an ISO 4217 code');
    }
    if (!EMAIL.test(request.customerEmail)) {
      fail('customer email is not an email');
    }
    if (
      request.captureLater &&
      request.method.type !== PaymentMethodType.Card
    ) {
      fail('only a card can be captured later');
    }
    const method = request.method;
    if (
      method.type === PaymentMethodType.Nequi &&
      !PHONE.test(method.phoneNumber)
    ) {
      fail('a Nequi phone has 10 digits and starts with 3');
    }
    if (
      method.type === PaymentMethodType.Card &&
      (!Number.isInteger(method.installments) ||
        method.installments < 1 ||
        method.installments > 36)
    ) {
      fail('card installments go from 1 to 36');
    }
    if (
      'description' in method &&
      (method.description.length === 0 ||
        method.description.length > MAX_DESCRIPTION)
    ) {
      fail('description must have 1 to 64 characters');
    }
  }
}
