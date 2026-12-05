import { Currency } from '@contracts/billing';
import { FakePaymentOutcome } from '../../../../../shared/enums/fake-payment-outcome.enum.js';
import { PaymentStatus } from '../../../domain/payment-status.enum.js';
import { FakePaymentProvider } from '../fake-payment-provider.js';

const request = {
  tenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01',
  invoiceId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9d01',
  invoiceNumber: 'FAC-000001',
  attempt: 1,
  attemptId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9e01',
  amountMinor: 49_900,
  currency: Currency.Cop,
};

describe('FakePaymentProvider', () => {
  it.each([
    [
      FakePaymentOutcome.Approved,
      {
        status: PaymentStatus.Approved,
        reference: 'fake-0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9e01',
      },
    ],
    [
      FakePaymentOutcome.Declined,
      { status: PaymentStatus.Declined, reason: 'card_declined' },
    ],
    [FakePaymentOutcome.Pending, { status: PaymentStatus.Pending }],
  ])('answers %s as configured', async (outcome, expected) => {
    await expect(
      new FakePaymentProvider(outcome).charge(request),
    ).resolves.toEqual(expected);
  });

  it('answers a repeated attempt with its first answer, as a provider with idempotency keys does', async () => {
    const provider = new FakePaymentProvider(FakePaymentOutcome.Approved);
    const first = await provider.charge(request);

    const repeated = await provider.charge(request);

    expect(repeated).toEqual(first);
    await expect(provider.find(request.attemptId)).resolves.toEqual(first);
  });

  it('gives the same answer for one attempt from two instances, as two replicas see it', async () => {
    const charged = await new FakePaymentProvider(
      FakePaymentOutcome.Approved,
    ).charge(request);

    await expect(
      new FakePaymentProvider(FakePaymentOutcome.Approved).find(
        request.attemptId,
      ),
    ).resolves.toEqual(charged);
    await expect(
      new FakePaymentProvider(FakePaymentOutcome.Approved).charge(request),
    ).resolves.toEqual(charged);
  });

  it('answers different attempts with different references', async () => {
    const provider = new FakePaymentProvider(FakePaymentOutcome.Approved);

    await expect(
      provider.charge({
        ...request,
        attempt: 2,
        attemptId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9e02',
      }),
    ).resolves.not.toEqual(await provider.charge(request));
  });
});
