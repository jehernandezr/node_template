import { Injectable } from '@nestjs/common';
import { InvoiceIssuedEvent } from '@contracts/billing';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { BillingSettings } from '../../../billing.settings.ts';
import { BillingDefaults } from '../../../shared/constants/billing-defaults.constants.ts';
import { SubscriptionsFacade } from '../../subscriptions/index.ts';
import { UsageFacade } from '../../usage/index.ts';
import { InvoiceComposer } from '../domain/invoice-composer.ts';
import { InvoiceNumbering } from '../ports/invoice-numbering.ts';
import { InvoiceRepository } from '../ports/invoice.repository.ts';
import { Invoice, type InvoiceState } from '../domain/invoice.ts';
import { InvoiceBooks } from './invoice-books.ts';

/**
 * Closes the expired period of the subscription and issues its invoice with the next sequence number, all in one
 * transaction with `billing.invoice.issued.v1` and its entry in the tenant's book. An ending trial is not
 * invoiced.
 */
@Injectable()
export class IssueInvoiceUseCase {
  private readonly series: string;

  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly numbering: InvoiceNumbering,
    private readonly subscriptions: SubscriptionsFacade,
    private readonly usage: UsageFacade,
    private readonly bus: MessageBus,
    private readonly books: InvoiceBooks,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    settings: BillingSettings,
  ) {
    this.series = settings.values.BILLING_INVOICE_SERIES;
  }

  /**
   * Closes the tenant's expired period and issues its invoice with the next number, in one transaction.
   * @param tenantId Tenant whose period closes.
   * @param today Closing date, `YYYY-MM-DD` in UTC.
   * @returns The issued invoice, or `null` when nothing was due or the period was a trial.
   */
  execute(tenantId: string, today: string): Promise<InvoiceState | null> {
    return this.transactions.runInTransaction(async () => {
      const closed = await this.subscriptions.closePeriod(tenantId, today);
      if (closed === null) {
        return null;
      }
      const plan = closed.plan.snapshot();
      const invoice = Invoice.issue({
        id: this.ids.next().toString(),
        number: await this.nextNumber(),
        periodStart: closed.start,
        periodEnd: closed.end,
        currency: plan.currency,
        lines: InvoiceComposer.lines({
          start: closed.start,
          end: closed.end,
          plan,
          prorationMinor: closed.prorationMinor,
          usage: await this.usage.levels(tenantId, closed.start, closed.end),
        }),
        now: this.clock.now(),
      });
      await this.invoices.insert(invoice);
      const state = invoice.snapshot();
      await this.books.issued(state);
      await this.bus.publish(
        InvoiceIssuedEvent,
        {
          tenantId,
          invoiceId: state.id,
          number: state.number,
          period: { start: state.periodStart, end: state.periodEnd },
          total: { amountMinor: state.totalMinor, currency: state.currency },
          issuedAt: state.issuedAt.toISOString(),
        },
        { tenantId },
      );
      return state;
    });
  }

  private async nextNumber(): Promise<string> {
    const sequence = await this.numbering.next(this.series);
    return `${this.series}-${String(sequence).padStart(BillingDefaults.invoiceNumberDigits, '0')}`;
  }
}
