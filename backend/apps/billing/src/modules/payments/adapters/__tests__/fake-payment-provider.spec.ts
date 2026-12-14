import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { Currency } from '@contracts/billing';
import { FakePaymentOutcome } from '../../../../shared/enums/fake-payment-outcome.enum.ts';
import { PaymentStatus } from '../../domain/payment-status.enum.ts';
import { FakePaymentProvider } from '../fake-payment-provider.ts';

const ids = new SequentialIdGenerator();
const ATTEMPT_ID = ids.next().toString();

const request = {
  tenantId: ids.next().toString(),
  invoiceId: ids.next().toString(),
  invoiceNumber: 'FAC-000001',
  attempt: 1,
  attemptId: ATTEMPT_ID,
  amountMinor: 49_900,
  currency: Currency.Cop,
};

describe('FakePaymentProvider', () => {
  it.each([
    [
      FakePaymentOutcome.Approved,
      {
        status: PaymentStatus.Approved,
        reference: `fake-${ATTEMPT_ID}`,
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
        attemptId: ids.next().toString(),
      }),
    ).resolves.not.toEqual(await provider.charge(request));
  });
});
