import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { PaymentGatewayErrorCode } from './payment-gateway-error-code.enum.ts';

/**
 * Catalog of the `@platform/payment-gateway` codes: the service that takes the payment maps them to its own public
 * errors, so every code is internal; only an unavailable gateway may be retried.
 */
export const paymentGatewayErrorCatalog = defineErrorCatalog(
  PaymentGatewayErrorCode,
  {
    [PaymentGatewayErrorCode.InvalidRequest]: ErrorSpecs.internal(
      422,
      false,
      'The payment request is missing a field the gateway needs or carries one it refuses.',
    ),
    [PaymentGatewayErrorCode.DuplicateReference]: ErrorSpecs.internal(
      409,
      false,
      'A payment reference was already used for another amount or method.',
    ),
    [PaymentGatewayErrorCode.UnknownIntent]: ErrorSpecs.internal(
      404,
      false,
      'The gateway knows no payment with that id.',
    ),
    [PaymentGatewayErrorCode.InvalidTransition]: ErrorSpecs.internal(
      409,
      false,
      'The payment is not in a state that allows the operation.',
    ),
    [PaymentGatewayErrorCode.Unsupported]: ErrorSpecs.internal(
      501,
      false,
      'The gateway does not offer the operation or the payment method.',
    ),
    [PaymentGatewayErrorCode.InvalidNotification]: ErrorSpecs.internal(
      401,
      false,
      'A gateway notification does not carry a valid checksum.',
    ),
    [PaymentGatewayErrorCode.GatewayUnavailable]: ErrorSpecs.internal(
      503,
      true,
      'The gateway did not answer or failed; the same request can be sent again.',
    ),
  },
);
