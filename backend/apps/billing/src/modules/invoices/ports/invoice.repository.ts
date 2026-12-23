import type { Currency, InvoiceStatus } from '@contracts/billing';
import type { Invoice } from '../domain/invoice.ts';

/** A page of invoices, newest to oldest. */
export interface InvoicePageRequest {
  readonly status?: InvoiceStatus;
  readonly afterId: string | null;
  readonly limit: number;
}

/** What reconciling a paid invoice needs: its total, its number, which travels to the provider, and when it was paid. */
export interface PaidInvoice {
  readonly id: string;
  readonly number: string;
  readonly totalMinor: number;
  readonly currency: Currency;
  readonly paidAt: Date;
}

/** Invoices of the tenant of the request context. */
export abstract class InvoiceRepository {
  /**
   * Stores a new invoice with its lines.
   * @param invoice Invoice to store.
   */
  abstract insert(invoice: Invoice): Promise<void>;
  /**
   * Reads an invoice of the tenant in scope.
   * @param invoiceId Invoice to read.
   * @returns The invoice, or `null` when the tenant does not have it.
   */
  abstract find(invoiceId: string): Promise<Invoice | null>;
  /**
   * Saves the changes of an invoice.
   * @param invoice Invoice read earlier and changed.
   * @throws OptimisticLockError if another write changed it since it was read.
   */
  abstract update(invoice: Invoice): Promise<void>;
  /**
   * Reads a page of the tenant invoices, newest first.
   * @param request Cursor and page size.
   * @returns The invoices of the page.
   */
  abstract page(request: InvoicePageRequest): Promise<readonly Invoice[]>;
  /**
   * Whether the tenant has any issued invoice or, with `status`, any in that state.
   * @param status Status to look for; any status when omitted.
   * @returns `true` when such an invoice exists.
   */
  abstract any(status?: InvoiceStatus): Promise<boolean>;

  /**
   * The invoices paid in a window, oldest payment first.
   * @param from Start of the window.
   * @param to End of the window, inclusive.
   * @param limit Most invoices to return.
   * @returns The paid invoices.
   */
  abstract paidBetween(
    from: Date,
    to: Date,
    limit: number,
  ): Promise<readonly PaidInvoice[]>;

  /**
   * The invoices issued in a window that no archive holds yet, oldest first.
   * @param from Start of the window.
   * @param before End of the window, excluded.
   * @param limit Most invoices to return.
   * @returns The invoices, with their lines.
   */
  abstract unarchived(
    from: Date,
    before: Date,
    limit: number,
  ): Promise<readonly Invoice[]>;

  /**
   * Records the archive that now holds some invoices of the tenant.
   * @param invoiceIds Invoices the archive holds.
   * @param fileId Stored file of the archive.
   */
  abstract markArchived(
    invoiceIds: readonly string[],
    fileId: string,
  ): Promise<void>;
}
