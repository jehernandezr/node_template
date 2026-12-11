import type { InvoiceSummary } from '@contracts/billing';

/** Tells the other billing modules whether a tenant already has invoices and which are still open. */
export abstract class InvoicesFacade {
  /**
   * Whether the tenant has any issued invoice: if so, its account can no longer be closed by deleting it.
   * @returns `true` when the tenant has at least one issued invoice.
   */
  abstract hasInvoices(): Promise<boolean>;

  /**
   * The invoices of the tenant still waiting to be paid: issued or failed, newest first.
   * @param limit Most invoices returned.
   * @returns Their summaries.
   */
  abstract open(limit: number): Promise<InvoiceSummary[]>;
}
