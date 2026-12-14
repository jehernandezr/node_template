import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { Currency } from '@contracts/billing';
import type { PaymentProvider } from '../../ports/payment-provider.ts';
import { PaymentStatus } from '../../domain/payment-status.enum.ts';
import { NonePaymentProvider } from '../none-payment-provider.ts';

const ids = new SequentialIdGenerator();

const ATTEMPT = ids.next().toString();

describe('NonePaymentProvider', () => {
  it('never charges: every attempt stays pending', async () => {
    const provider: PaymentProvider = new NonePaymentProvider();

    await expect(
      provider.charge({
        attemptId: ATTEMPT,
        tenantId: ids.next().toString(),
        invoiceId: ids.next().toString(),
        invoiceNumber: 'INV-1',
        attempt: 1,
        amountMinor: 1_000,
        currency: Currency.Usd,
      }),
    ).resolves.toEqual({ status: PaymentStatus.Pending });
    await expect(provider.find(ATTEMPT)).resolves.toEqual({
      status: PaymentStatus.Pending,
    });
  });
});
