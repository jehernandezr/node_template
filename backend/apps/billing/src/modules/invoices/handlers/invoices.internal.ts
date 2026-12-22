import { Injectable } from '@nestjs/common';
import {
  ListInvoiceChangesRpc,
  MarkInvoiceFailedRpc,
  MarkInvoicePaidRpc,
  ReconcilePaymentsRpc,
  type InvoiceChangePage,
  type InvoiceStateResult,
  type ListInvoiceChangesInput,
  type MarkInvoiceFailedInput,
  type MarkInvoicePaidInput,
  type ReconcilePaymentsInput,
  type ReconcilePaymentsResult,
} from '@contracts/billing';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import { LocalInvoicesFacade } from '../application/local-invoices.facade.ts';
import { ReconcilePaymentsUseCase } from '../application/reconcile-payments.use-case.ts';
import { RecordPaymentNoticeUseCase } from '../application/record-payment-notice.use-case.ts';
import type { InvoiceState } from '../domain/invoice.ts';

/**
 * The result of a charge that the provider reports later, as its webhook would, the invoice history
 * another service uses to backfill its copy, and the reconciliation of the provider settlement report.
 */
@Injectable()
export class InvoicesInternalHandler {
  constructor(
    private readonly notices: RecordPaymentNoticeUseCase,
    private readonly invoices: LocalInvoicesFacade,
    private readonly reconciliation: ReconcilePaymentsUseCase,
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
   * Applies the payment reported by the provider to the attempt it refers to.
   * @param input Payment notice with its reference, its amount and the attempt, if it came from billing.
   * @returns The invoice state.
   * @throws BillingError `BILLING.INVOICE.NOT_FOUND`, `BILLING.INVOICE.INVALID_STATE` or
   *   `BILLING.INVOICE.AMOUNT_MISMATCH`.
   */
  @InternalHandler(MarkInvoicePaidRpc)
  async markPaid(
    input: MarkInvoicePaidInput,
  ): Promise<HandlerResult<InvoiceStateResult>> {
    return InvoicesInternalHandler.stateOf(
      await this.notices.paid({
        tenantId: input.tenantId,
        invoiceId: input.invoiceId,
        paidAt: new Date(input.paidAt),
        reference: input.reference,
        amount: input.amount,
        ...(input.attemptId === undefined
          ? {}
          : { attemptId: input.attemptId }),
      }),
    );
  }

  /**
   * Applies the rejection reported by the provider to the attempt it refers to; repeating it does not use up a retry.
   * @param input Rejection notice with its reason and the attempt, if it came from billing.
   * @returns The invoice state.
   * @throws BillingError `BILLING.INVOICE.NOT_FOUND` or `BILLING.INVOICE.INVALID_STATE`.
   */
  @InternalHandler(MarkInvoiceFailedRpc)
  async markFailed(
    input: MarkInvoiceFailedInput,
  ): Promise<HandlerResult<InvoiceStateResult>> {
    return InvoicesInternalHandler.stateOf(
      await this.notices.failed({
        tenantId: input.tenantId,
        invoiceId: input.invoiceId,
        failedAt: new Date(input.failedAt),
        ...(input.reason === undefined ? {} : { reason: input.reason }),
        ...(input.attemptId === undefined
          ? {}
          : { attemptId: input.attemptId }),
      }),
    );
  }

  private static stateOf(
    invoice: InvoiceState,
  ): HandlerResult<InvoiceStateResult> {
    return {
      outcome: RpcOutcome.success({
        invoiceId: invoice.id,
        status: invoice.status,
      }),
    };
  }
}
