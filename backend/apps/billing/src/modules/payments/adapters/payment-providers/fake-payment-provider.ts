import { FakePaymentOutcome } from '../../../../shared/enums/fake-payment-outcome.enum.js';
import {
  PaymentProvider,
  type PaymentResult,
  type ProviderCharge,
} from '../../domain/ports/payment-provider.js';
import { PaymentStatus } from '../../domain/payment-status.enum.js';

/**
 * Template charge provider: always responds with what `BILLING_FAKE_PAYMENT_OUTCOME` says. Its answer is derived from
 * the attempt id alone and it keeps no state, so every replica, and a repeated request with the same idempotency key,
 * gets the same answer without a second charge, and `find` answers every attempt as if its request had reached it.
 */
export class FakePaymentProvider extends PaymentProvider {
  constructor(private readonly outcome: FakePaymentOutcome) {
    super();
  }

  override async charge(request: ProviderCharge): Promise<PaymentResult> {
    return this.resultFor(request.attemptId);
  }

  override async find(attemptId: string): Promise<PaymentResult | undefined> {
    return this.resultFor(attemptId);
  }

  private resultFor(attemptId: string): PaymentResult {
    switch (this.outcome) {
      case FakePaymentOutcome.Approved:
        return {
          status: PaymentStatus.Approved,
          reference: `fake-${attemptId}`,
        };
      case FakePaymentOutcome.Declined:
        return { status: PaymentStatus.Declined, reason: 'card_declined' };
      case FakePaymentOutcome.Pending:
        return { status: PaymentStatus.Pending };
    }
  }
}
