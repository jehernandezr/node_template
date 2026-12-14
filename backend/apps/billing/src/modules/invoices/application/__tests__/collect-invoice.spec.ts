import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { DurationMs } from '@platform/kernel';
import { InvoiceStatus } from '@contracts/billing';
import { PaymentStatus } from '../../../payments/index.ts';
import { InvoicesHarness } from '../../__tests__/utils/index.ts';

const ids = new SequentialIdGenerator();

const TENANT = InvoicesHarness.TENANT;
const INVOICE = ids.next().toString();

describe('CollectInvoiceUseCase', () => {
  it('charges a due invoice and marks it paid when the provider approves', async () => {
    const harness = new InvoicesHarness([PaymentStatus.Approved]);
    await harness.issue(INVOICE);

    await harness.collect().execute(TENANT, INVOICE);

    expect(harness.payments.charges).toEqual([
      expect.objectContaining({
        invoiceId: INVOICE,
        attempt: 1,
        amountMinor: 189_000,
      }),
    ]);
    expect(harness.invoices.stateOf(INVOICE)?.status).toBe(InvoiceStatus.Paid);
  });

  it('retries a declined invoice on its schedule with the next attempt, and not before', async () => {
    const harness = new InvoicesHarness([
      PaymentStatus.Declined,
      PaymentStatus.Approved,
    ]);
    await harness.issue(INVOICE);
    await harness.collect().execute(TENANT, INVOICE);

    harness.clock.advance(DurationMs.Day - 1);
    await harness.collect().execute(TENANT, INVOICE);
    expect(harness.payments.charges).toHaveLength(1);

    harness.clock.advance(1);
    await harness.collect().execute(TENANT, INVOICE);

    expect(harness.payments.charges.map((charge) => charge.attempt)).toEqual([
      1, 2,
    ]);
    expect(harness.invoices.stateOf(INVOICE)?.status).toBe(InvoiceStatus.Paid);
  });

  it('stops charging once every retry of the schedule was declined', async () => {
    const harness = new InvoicesHarness([
      PaymentStatus.Declined,
      PaymentStatus.Declined,
      PaymentStatus.Declined,
      PaymentStatus.Declined,
    ]);
    await harness.issue(INVOICE);

    for (let day = 0; day < 15; day++) {
      await harness.collect().execute(TENANT, INVOICE);
      harness.clock.advance(DurationMs.Day);
    }

    expect(harness.payments.charges).toHaveLength(4);
    expect(harness.invoices.stateOf(INVOICE)).toMatchObject({
      status: InvoiceStatus.Failed,
      failedAttempts: 4,
      nextCollectionAt: null,
    });
  });

  it('settles an invoice with nothing to charge without calling the provider', async () => {
    const harness = new InvoicesHarness();
    await harness.issue(INVOICE, 0);

    await harness.collect().execute(TENANT, INVOICE);

    expect(harness.payments.charges).toEqual([]);
    expect(harness.invoices.stateOf(INVOICE)?.status).toBe(InvoiceStatus.Paid);
  });

  it('leaves a pending charge to the notice of the provider', async () => {
    const harness = new InvoicesHarness([PaymentStatus.Pending]);
    await harness.issue(INVOICE);

    await harness.collect().execute(TENANT, INVOICE);

    expect(harness.invoices.stateOf(INVOICE)?.status).toBe(
      InvoiceStatus.Issued,
    );
  });
});
