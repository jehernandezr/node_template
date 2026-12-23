import type { ArchiveMonth } from '../domain/archive-month.ts';

/** An invoice of some tenant, for the jobs that walk all shards. */
export interface TenantInvoice {
  readonly tenantId: string;
  readonly invoiceId: string;
}

/** A month of some tenant with invoices no archive holds yet. */
export interface TenantArchiveMonth {
  readonly tenantId: string;
  readonly month: ArchiveMonth;
}

/** Queries over the invoices of all tenants, across all shards, for the jobs. */
export abstract class InvoiceMaintenance {
  /**
   * Unpaid invoices whose charge is due: newly issued or with an overdue retry.
   * @param now Reference instant.
   * @returns The invoices of all shards, excluding tenants already moved.
   */
  abstract dueForCollection(now: Date): Promise<readonly TenantInvoice[]>;

  /**
   * The months, per tenant, with invoices issued before an instant that no archive holds yet, oldest first.
   * @param before Instant the invoices were issued before.
   * @param limit Most invoices to look at; their distinct tenant months are returned.
   * @returns The tenant months of all shards, excluding tenants already moved.
   */
  abstract unarchivedMonths(
    before: Date,
    limit: number,
  ): Promise<readonly TenantArchiveMonth[]>;
}
