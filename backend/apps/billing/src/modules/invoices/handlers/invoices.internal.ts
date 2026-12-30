import { Injectable } from '@nestjs/common';
import {
  ArchiveTenantInvoicesRpc,
  ListInvoiceChangesRpc,
  ReconcilePaymentsRpc,
  type ArchiveTenantInvoicesInput,
  type ArchiveTenantInvoicesResult,
  type InvoiceChangePage,
  type ListInvoiceChangesInput,
  type ReconcilePaymentsInput,
  type ReconcilePaymentsResult,
} from '@contracts/billing';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import { ArchiveInvoiceMonthsUseCase } from '../application/archive-invoice-months.use-case.ts';
import { LocalInvoicesFacade } from '../application/local-invoices.facade.ts';
import { ReconcilePaymentsUseCase } from '../application/reconcile-payments.use-case.ts';

/**
 * The invoice history another service uses to backfill its copy, the reconciliation of the provider settlement report
 * and the archive of a closing tenant.
 */
@Injectable()
export class InvoicesInternalHandler {
  constructor(
    private readonly invoices: LocalInvoicesFacade,
    private readonly reconciliation: ReconcilePaymentsUseCase,
    private readonly archive: ArchiveInvoiceMonthsUseCase,
  ) {}

  /**
   * Reconciles the provider settlement report of a window against the invoices paid in it.
   * @param input Tenant, run name, window and settlement lines.
   * @returns What matched and the exceptions the run opened and closed.
   */
  @InternalHandler(ReconcilePaymentsRpc)
  async reconcilePayments(
    input: ReconcilePaymentsInput,
  ): Promise<HandlerResult<ReconcilePaymentsResult>> {
    return {
      outcome: RpcOutcome.success(await this.reconciliation.execute(input)),
    };
  }

  /**
   * Returns a page of the tenant's invoice history, newest to oldest.
   * @param input Tenant, page size and cursor.
   * @returns The page and the cursor of the next one.
   */
  @InternalHandler(ListInvoiceChangesRpc)
  async listChanges(
    input: ListInvoiceChangesInput,
  ): Promise<HandlerResult<InvoiceChangePage>> {
    return {
      outcome: RpcOutcome.success(await this.invoices.changes(input)),
    };
  }

  /**
   * Archives every invoice of a closing tenant that has no archive yet.
   * @param input Tenant.
   * @returns How many invoices were archived.
   */
  @InternalHandler(ArchiveTenantInvoicesRpc)
  async archiveTenant(
    input: ArchiveTenantInvoicesInput,
  ): Promise<HandlerResult<ArchiveTenantInvoicesResult>> {
    return {
      outcome: RpcOutcome.success(
        await this.archive.archiveTenant(input.tenantId),
      ),
    };
  }
}
