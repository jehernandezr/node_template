import type { IntentRequest } from '../../intents/payment-intent.ts';
import type { PaymentMethod } from '../../intents/payment-method.ts';
import { PaymentMethodType } from '../../intents/payment-method-type.enum.ts';
import { SandboxPaymentGateway } from '../../sandbox/sandbox-payment-gateway.ts';

/** Payment requests of 50.000 pesos, approved by the sandbox unless another method is given. */
export class PaymentRequestSamples {
  /**
   * A request paid with a method.
   * @param method How it is paid; the approved sandbox card by default.
   * @param reference Its reference.
   * @returns The request.
   */
  static of(
    method: PaymentMethod = PaymentRequestSamples.card(),
    reference = 'order-1',
  ): IntentRequest {
    return {
      reference,
      amountMinor: 5_000_000,
      currency: 'COP',
      customerEmail: 'customer@example.com',
      method,
      redirectUrl: 'https://shop.example.com/return',
      captureLater: false,
      acceptance: {
        termsToken: 'terms-token',
        personalDataToken: 'data-token',
      },
    };
  }

  /**
   * A card in one installment.
   * @param token Its token; the approved sandbox one by default.
   * @returns The method.
   */
  static card(
    token: string = SandboxPaymentGateway.APPROVED.cardToken,
  ): PaymentMethod {
    return { type: PaymentMethodType.Card, token, installments: 1 };
  }

  /**
   * A Nequi wallet.
   * @param phoneNumber Its phone; the approved sandbox one by default.
   * @returns The method.
   */
  static nequi(
    phoneNumber: string = SandboxPaymentGateway.APPROVED.phoneNumber,
  ): PaymentMethod {
    return { type: PaymentMethodType.Nequi, phoneNumber };
  }

  /**
   * A PSE debit of a person.
   * @param bankCode Their bank; the approved sandbox one by default.
   * @returns The method.
   */
  static pse(
    bankCode: string = SandboxPaymentGateway.APPROVED.bankCode,
  ): PaymentMethod {
    return {
      type: PaymentMethodType.Pse,
      company: false,
      legalIdType: 'CC',
      legalId: '1020304050',
      bankCode,
      description: 'Order 1',
    };
  }
}
