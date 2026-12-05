import { Injectable } from '@nestjs/common';
import type {
  ChargeRequest,
  PaymentResult,
} from '../domain/ports/payment-provider.js';
import { ChargeInvoiceUseCase } from './use-cases/charge-invoice.use-case.js';
import {
  PaymentsFacade,
  type PaymentNotice,
  type RecordedNotice,
} from './payments.facade.js';
import { RecordPaymentResultUseCase } from './use-cases/record-payment-result.use-case.js';

/** `PaymentsFacade` inside the billing process itself. */
@Injectable()
export class LocalPaymentsFacade extends PaymentsFacade {
  constructor(
    private readonly chargeInvoice: ChargeInvoiceUseCase,
    private readonly recordResult: RecordPaymentResultUseCase,
  ) {
    super();
  }

  /**
   * Charges the attempt with `ChargeInvoiceUseCase`, which never charges the same one twice.
   * @param request Invoice, attempt number and amount to charge.
   * @returns The provider's answer, or `Requested` if another run has the attempt in flight.
   */
  override charge(request: ChargeRequest): Promise<PaymentResult> {
    return this.chargeInvoice.execute(request);
  }

  /**
   * Records the provider notice with `RecordPaymentResultUseCase`.
   * @param notice Notice from the provider.
   * @returns The attempt the notice belongs to, and whether it was recorded as a new one.
   * @throws BillingError `BILLING.INVOICE.NOT_FOUND` if `attemptId` is not an attempt of the invoice, or
   *   `BILLING.INVOICE.INVALID_STATE` if the notice contradicts the result already recorded for its attempt or the
   *   attempt it would take is open on behalf of another charge.
   */
  override record(notice: PaymentNotice): Promise<RecordedNotice> {
    return this.recordResult.execute(notice);
  }
}
