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
  private readonly archives = new Map<string, string>();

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

  override async unarchived(
    from: Date,
    before: Date,
    limit: number,
  ): Promise<readonly Invoice[]> {
    return [...this.stored.values()]
      .filter((invoice) => {
        const state = invoice.snapshot();
        return (
          !this.archives.has(state.id) &&
          state.issuedAt >= from &&
          state.issuedAt < before
        );
      })
      .sort(
        (a, b) =>
          a.snapshot().issuedAt.getTime() - b.snapshot().issuedAt.getTime(),
      )
      .slice(0, limit)
      .map((invoice) => Invoice.rehydrate(invoice.snapshot()));
  }

  override async markArchived(
    invoiceIds: readonly string[],
    fileId: string,
  ): Promise<void> {
    for (const invoiceId of invoiceIds) {
      if (this.stored.has(invoiceId) && !this.archives.has(invoiceId)) {
        this.archives.set(invoiceId, fileId);
      }
    }
  }

  /** The file of the archive that holds an invoice, or `null` while none does. */
  archiveOf(invoiceId: string): string | null {
    return this.archives.get(invoiceId) ?? null;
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
