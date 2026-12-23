import { ArchiveMonth } from '../../domain/archive-month.ts';
import {
  InvoiceMaintenance,
  type TenantArchiveMonth,
  type TenantInvoice,
} from '../../ports/invoice-maintenance.ts';
import type { InMemoryInvoices } from './in-memory-invoices.ts';

/** `InvoiceMaintenance` over the invoices of the one tenant the in-memory repository keeps. */
export class TenantInvoiceMaintenance extends InvoiceMaintenance {
  constructor(
    private readonly tenantId: string,
    private readonly invoices: InMemoryInvoices,
  ) {
    super();
  }

  override async dueForCollection(
    now: Date,
  ): Promise<readonly TenantInvoice[]> {
    return this.invoices
      .all()
      .filter((invoice) => invoice.isDueForCollection(now))
      .map((invoice) => ({
        tenantId: this.tenantId,
        invoiceId: invoice.snapshot().id,
      }));
  }

  override async unarchivedMonths(
    before: Date,
    limit: number,
  ): Promise<readonly TenantArchiveMonth[]> {
    const months = new Map<string, TenantArchiveMonth>();
    for (const invoice of this.invoices.all().slice(0, limit)) {
      const state = invoice.snapshot();
      if (
        state.issuedAt < before &&
        this.invoices.archiveOf(state.id) === null
      ) {
        const month = ArchiveMonth.of(state.issuedAt);
        months.set(month.label, { tenantId: this.tenantId, month });
      }
    }
    return [...months.values()];
  }
}
