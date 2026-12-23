import { Injectable } from '@nestjs/common';
import { IdGenerator } from '@platform/kernel';
import {
  EntrySide,
  Ledger,
  type JournalLine,
  type LedgerAccount,
} from '@platform/ledger';
import type { InvoiceState } from '../domain/invoice.ts';

/**
 * Keeps the tenant's book of its invoices: an issued invoice is owed to billing (receivables against subscription
 * income) and a paid one turns into money the payment provider holds (collections against receivables). Each currency
 * has its own accounts, opened on first use. An invoice whose total is zero moves nothing; a negative one, from a plan
 * price that dropped within the period, is posted on the opposite sides and is never collected.
 */
@Injectable()
export class InvoiceBooks {
  /** Codes of the billing chart; the currency follows a dot. */
  static readonly RECEIVABLES = '130505';
  static readonly INCOME = '4155';
  static readonly COLLECTIONS = '111005';

  private static readonly NAMES: Readonly<Record<string, string>> = {
    [InvoiceBooks.RECEIVABLES]: 'Subscription receivables',
    [InvoiceBooks.INCOME]: 'Subscription income',
    [InvoiceBooks.COLLECTIONS]: 'Collections at the provider',
  };

  constructor(
    private readonly ledger: Ledger,
    private readonly ids: IdGenerator,
  ) {}

  /**
   * Posts an issued invoice: receivables debited and income credited by its total.
   * @param invoice Issued invoice.
   */
  async issued(invoice: InvoiceState): Promise<void> {
    if (invoice.totalMinor === 0) {
      return;
    }
    await this.post(
      invoice,
      invoice.issuedAt,
      `Invoice ${invoice.number} issued`,
      this.account(InvoiceBooks.RECEIVABLES, invoice),
      this.account(InvoiceBooks.INCOME, invoice),
    );
  }

  /**
   * Posts a paid invoice: collections debited and receivables credited by its total.
   * @param invoice Paid invoice.
   * @param paidAt Instant of the payment.
   */
  async paid(invoice: InvoiceState, paidAt: Date): Promise<void> {
    if (invoice.totalMinor <= 0) {
      return;
    }
    await this.post(
      invoice,
      paidAt,
      `Invoice ${invoice.number} paid`,
      this.account(InvoiceBooks.COLLECTIONS, invoice),
      this.account(InvoiceBooks.RECEIVABLES, invoice),
    );
  }

  private async post(
    invoice: InvoiceState,
    at: Date,
    description: string,
    debited: LedgerAccount,
    credited: LedgerAccount,
  ): Promise<void> {
    await this.ledger.openAccount(debited);
    await this.ledger.openAccount(credited);
    const amountMinor = Math.abs(invoice.totalMinor);
    const [debit, credit] =
      invoice.totalMinor > 0 ? [debited, credited] : [credited, debited];
    const lines: JournalLine[] = [
      { accountCode: debit.code, side: EntrySide.Debit, amountMinor },
      { accountCode: credit.code, side: EntrySide.Credit, amountMinor },
    ];
    await this.ledger.post(
      {
        entryId: this.ids.next().toString(),
        valueDate: at.toISOString().slice(0, 10),
        description,
        reference: invoice.number,
        lines,
      },
      at,
    );
  }

  private account(base: string, invoice: InvoiceState): LedgerAccount {
    const income = base === InvoiceBooks.INCOME;
    return {
      code: `${base}.${invoice.currency}`,
      name: `${InvoiceBooks.NAMES[base] ?? base} ${invoice.currency}`,
      normalSide: income ? EntrySide.Credit : EntrySide.Debit,
      currency: invoice.currency,
    };
  }
}
