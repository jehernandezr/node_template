import { InvoiceStatus } from '@contracts/billing';

/**
 * How far an invoice has progressed in its collection: an issued one can fail or be paid, a failed one can still be paid and
 * a paid one no longer changes. A late event with less progress does not return the invoice to an earlier status.
 */
export class InvoiceProgress {
  private static readonly RANK: Readonly<Record<InvoiceStatus, number>> = {
    [InvoiceStatus.Draft]: 0,
    [InvoiceStatus.Issued]: 1,
    [InvoiceStatus.Void]: 1,
    [InvoiceStatus.Failed]: 2,
    [InvoiceStatus.Paid]: 3,
  };

  /**
   * Orders invoice statuses so a late message never moves an invoice back.
   * @param status Invoice status.
   * @returns Its rank; higher is later.
   */
  static rankOf(status: InvoiceStatus): number {
    return InvoiceProgress.RANK[status];
  }
}
