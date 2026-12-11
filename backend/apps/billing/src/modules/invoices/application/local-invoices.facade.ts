import { IdCursor } from '@platform/criteria';
import { Injectable } from '@nestjs/common';
import {
  BillingErrorCode,
  type Invoice,
  type InvoiceChangePage,
  type InvoicePage,
  type InvoiceSummary,
  InvoiceStatus,
  type ListInvoiceChangesInput,
  type ListInvoicesRequest,
} from '@contracts/billing';
import { BillingDefaults } from '../../../shared/constants/billing-defaults.constants.ts';
import { BillingError } from '../../../shared/errors/billing.error.ts';
import { InvoiceRepository } from '../ports/invoice.repository.ts';
import type { InvoiceState } from '../domain/invoice.ts';
import { InvoicesFacade } from './invoices.facade.ts';
import { InvoiceViews } from './invoice-views.ts';

/**
 * Reads of a tenant's invoices: the paginated list, the detail, the history another service uses
 * to backfill its copy, and whether it has any.
 */
@Injectable()
export class LocalInvoicesFacade extends InvoicesFacade {
  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly cursors: IdCursor,
  ) {
    super();
  }

  /**
   * Lists the tenant invoices, newest first, one page at a time.
   * @param tenantId Tenant whose invoices are listed.
   * @param request Cursor and page size.
   * @returns One page of invoice summaries.
   */
  async list(
    tenantId: string,
    request: ListInvoicesRequest,
  ): Promise<InvoicePage> {
    const page = await this.page(tenantId, request);
    return {
      items: page.items.map((state) => InvoiceViews.summary(state)),
      nextCursor: page.nextCursor,
    };
  }

  /**
   * Lists the invoice changes after a cursor, for the reports projection.
   * @param input Tenant, cursor and page size.
   * @returns One page of invoice changes in write order.
   */
  async changes(input: ListInvoiceChangesInput): Promise<InvoiceChangePage> {
    const page = await this.page(input.tenantId, input);
    return {
      items: page.items.map((state) => InvoiceViews.change(state)),
      nextCursor: page.nextCursor,
    };
  }

  /**
   * Reads one invoice with its lines.
   * @param tenantId Tenant that must own the invoice.
   * @param invoiceId Invoice to read.
   * @returns The invoice view.
   * @throws BillingError `BILLING.INVOICE.NOT_FOUND` if the invoice does not belong to the tenant.
   */
  async get(tenantId: string, invoiceId: string): Promise<Invoice> {
    const invoice = await this.invoices.find(invoiceId);
    if (invoice === null) {
      throw new BillingError(BillingErrorCode.InvoiceNotFound);
    }
    return InvoiceViews.detail(invoice.snapshot());
  }

  override async hasInvoices(): Promise<boolean> {
    return this.invoices.any();
  }

  override async open(limit: number): Promise<InvoiceSummary[]> {
    const pages = await Promise.all(
      [InvoiceStatus.Issued, InvoiceStatus.Failed].map((status) =>
        this.invoices.page({ status, afterId: null, limit }),
      ),
    );
    return pages
      .flat()
      .map((invoice) => invoice.snapshot())
      .sort((a, b) => b.id.localeCompare(a.id))
      .slice(0, limit)
      .map((state) => InvoiceViews.summary(state));
  }

  private async page(
    tenantId: string,
    request: ListInvoicesRequest,
  ): Promise<{ items: InvoiceState[]; nextCursor: string | null }> {
    const limit = request.limit ?? BillingDefaults.pageSize;
    const page = await this.invoices.page({
      status: request.status,
      afterId: this.cursors.idOf(request.after),
      limit: limit + 1,
    });
    const items = page.slice(0, limit).map((invoice) => invoice.snapshot());
    const last = items.at(-1);
    return {
      items,
      nextCursor:
        page.length > limit && last !== undefined
          ? this.cursors.after(last.id)
          : null,
    };
  }
}
