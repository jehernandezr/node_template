import { Currency, InvoiceLineKind } from '@contracts/billing';
import { InMemoryLedger } from '@platform/ledger';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { Invoice } from '../../domain/invoice.ts';
import { InvoiceBooks } from '../invoice-books.ts';

const ids = new SequentialIdGenerator();
const clock = new FixedClock();

const invoiceOf = (amountMinor: number) =>
  Invoice.issue({
    id: ids.next().toString(),
    number: 'FAC-000001',
    periodStart: '2026-11-01',
    periodEnd: '2026-11-30',
    currency: Currency.Cop,
    lines: [{ kind: InvoiceLineKind.PlanChange, amountMinor }],
    now: clock.now(),
  }).snapshot();

const setup = () => {
  const ledger = new InMemoryLedger();
  return { ledger, books: new InvoiceBooks(ledger, ids) };
};

const balances = async (ledger: InMemoryLedger) =>
  Object.fromEntries(
    (await ledger.trialBalance('9999-12-31')).map((row) => [
      row.accountCode,
      row.balanceMinor,
    ]),
  );

describe('InvoiceBooks', () => {
  it('owes an issued invoice as income and moves it to collections once paid', async () => {
    const { ledger, books } = setup();
    const invoice = invoiceOf(189_000);

    await books.issued(invoice);
    await books.paid(invoice, clock.now());

    await expect(balances(ledger)).resolves.toEqual({
      '111005.COP': 189_000,
      '130505.COP': 0,
      '4155.COP': 189_000,
    });
  });

  it('posts a negative invoice on the opposite sides and never collects it', async () => {
    const { ledger, books } = setup();
    const invoice = invoiceOf(-5_000);

    await books.issued(invoice);
    await books.paid(invoice, clock.now());

    await expect(balances(ledger)).resolves.toEqual({
      '130505.COP': -5_000,
      '4155.COP': -5_000,
    });
  });

  it('moves nothing for an invoice of zero', async () => {
    const { ledger, books } = setup();
    const invoice = invoiceOf(0);

    await books.issued(invoice);
    await books.paid(invoice, clock.now());

    await expect(ledger.accounts()).resolves.toEqual([]);
  });
});
