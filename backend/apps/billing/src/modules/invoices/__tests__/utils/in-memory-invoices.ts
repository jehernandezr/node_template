import { InvoiceStatus } from '@contracts/billing';
import {
  InvoiceRepository,
  type InvoicePageRequest,
  type PaidInvoice,
} from '../../ports/invoice.repository.ts';
import { Invoice } from '../../domain/invoice.ts';

/** Invoices of one tenant kept in memory as snapshots, so a change is only seen once saved. */
export class InMemoryInvoices extends InvoiceRepository {
  private readonly stored = new Map<string, Invoice>();

  override async insert(invoice: Invoice): Promise<void> {
    this.stored.set(
      invoice.snapshot().id,
      Invoice.rehydrate(invoice.snapshot()),
    );
  }

  override async find(invoiceId: string): Promise<Invoice | null> {
    const invoice = this.stored.get(invoiceId);
    return invoice === undefined ? null : Invoice.rehydrate(invoice.snapshot());
  }

  override async update(invoice: Invoice): Promise<void> {
    this.stored.set(
      invoice.snapshot().id,
      Invoice.rehydrate(invoice.snapshot()),
    );
  }

  override async page(
    request: InvoicePageRequest,
  ): Promise<readonly Invoice[]> {
    return [...this.stored.values()].slice(0, request.limit);
  }

  override async any(status?: InvoiceStatus): Promise<boolean> {
    return [...this.stored.values()].some(
      (invoice) => status === undefined || invoice.snapshot().status === status,
    );
  }

  override async paidBetween(
    from: Date,
    to: Date,
    limit: number,
  ): Promise<readonly PaidInvoice[]> {
    return [...this.stored.values()]
      .map((invoice) => invoice.snapshot())
      .flatMap((state) =>
        state.status === InvoiceStatus.Paid &&
        state.paidAt !== undefined &&
        state.paidAt >= from &&
        state.paidAt <= to
          ? [
              {
                id: state.id,
                number: state.number,
                totalMinor: state.totalMinor,
                currency: state.currency,
                paidAt: state.paidAt,
              },
            ]
          : [],
      )
      .sort((a, b) => a.paidAt.getTime() - b.paidAt.getTime())
      .slice(0, limit);
  }

  /** The stored state of an invoice. */
  stateOf(invoiceId: string) {
    return this.stored.get(invoiceId)?.snapshot();
  }

  /** Every stored invoice, as a later read would see it. */
  all(): readonly Invoice[] {
    return [...this.stored.values()];
  }
}
