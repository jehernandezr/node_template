import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { Currency } from '@contracts/billing';
import { FakePaymentOutcome } from '../../../../shared/enums/fake-payment-outcome.enum.ts';
import { PaymentProviderKind } from '../../../../shared/enums/payment-provider-kind.enum.ts';
import { PaymentStatus } from '../../domain/payment-status.enum.ts';
import { FakePaymentProvider } from '../fake-payment-provider.ts';
import { NonePaymentProvider } from '../none-payment-provider.ts';
import { PaymentProviderSelector } from '../payment-provider-selector.ts';

const ids = new SequentialIdGenerator();

const settingsWith = (outcome: FakePaymentOutcome) => ({
  BILLING_PAYMENT_PROVIDER: PaymentProviderKind.Fake,
  BILLING_FAKE_PAYMENT_OUTCOME: outcome,
});

describe('PaymentProviderSelector', () => {
  it('builds the fake provider with the configured outcome', async () => {
    const provider = new PaymentProviderSelector().select(
      settingsWith(FakePaymentOutcome.Pending),
    );

    expect(provider).toBeInstanceOf(FakePaymentProvider);
    await expect(
      provider.charge({
        attemptId: ids.next().toString(),
        tenantId: ids.next().toString(),
        invoiceId: ids.next().toString(),
        invoiceNumber: 'INV-1',
        attempt: 1,
        amountMinor: 1_000,
        currency: Currency.Usd,
      }),
    ).resolves.toMatchObject({ status: PaymentStatus.Pending });
  });

  it('builds the provider that never charges for none', () => {
    expect(
      new PaymentProviderSelector().select({
        BILLING_PAYMENT_PROVIDER: PaymentProviderKind.None,
        BILLING_FAKE_PAYMENT_OUTCOME: FakePaymentOutcome.Approved,
      }),
    ).toBeInstanceOf(NonePaymentProvider);
  });
});
