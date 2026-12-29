import { ActingMember } from '@platform/auth';
import type { Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import {
  GetInvoiceRoute,
  ListInvoicesRoute,
  RecordPaymentFailedRoute,
  RecordPaymentPaidRoute,
  type GetInvoiceRequest,
  type Invoice,
  type InvoicePage,
  type InvoiceStateResult,
  type ListInvoicesRequest,
  type MarkInvoiceFailedInput,
  type MarkInvoicePaidInput,
} from '@contracts/billing';
import { BillingResource } from '../../../shared/enums/billing-resource.enum.ts';
import { LocalInvoicesFacade } from '../application/local-invoices.facade.ts';
import { RecordPaymentNoticeUseCase } from '../application/record-payment-notice.use-case.ts';
import type { InvoiceState } from '../domain/invoice.ts';

/** HTTP routes of the invoices of the actor's tenant and the signed payment notices of the provider. */
@Resource(BillingResource.Invoices)
export class InvoicesController {
  constructor(
    private readonly invoices: LocalInvoicesFacade,
    private readonly notices: RecordPaymentNoticeUseCase,
  ) {}

  /**
   * Lists the invoices of the actor's tenant.
   * @param input Cursor and page size.
   * @param actor Signed-in actor; its tenant is read.
   * @returns One page of invoices.
   */
  @Endpoint(ListInvoicesRoute)
  list(
    @Input() input: ListInvoicesRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<InvoicePage> {
    return this.invoices.list(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Reads one invoice of the actor's tenant.
   * @param input Invoice id.
   * @param actor Signed-in actor; its tenant is read.
   * @returns The invoice with its lines.
   */
  @Endpoint(GetInvoiceRoute)
  get(
    @Input() input: GetInvoiceRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<Invoice> {
    return this.invoices.get(ActingMember.of(actor).tenantId, input.invoiceId);
  }

  /**
   * Applies the signed payment notice of the provider to the attempt it refers to.
   * @param input Payment notice with its reference, its amount and the attempt, if it came from billing.
   * @returns The invoice state.
   * @throws BillingError `BILLING.INVOICE.NOT_FOUND`, `BILLING.INVOICE.INVALID_STATE` or
   *   `BILLING.INVOICE.AMOUNT_MISMATCH`.
   */
  @Endpoint(RecordPaymentPaidRoute)
  async markPaid(
    @Input() input: MarkInvoicePaidInput,
  ): Promise<InvoiceStateResult> {
    return InvoicesController.stateOf(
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
   * Applies the signed rejection notice of the provider to the attempt it refers to; repeating it does not use up a retry.
   * @param input Rejection notice with its reason and the attempt, if it came from billing.
   * @returns The invoice state.
   * @throws BillingError `BILLING.INVOICE.NOT_FOUND` or `BILLING.INVOICE.INVALID_STATE`.
   */
  @Endpoint(RecordPaymentFailedRoute)
  async markFailed(
    @Input() input: MarkInvoiceFailedInput,
  ): Promise<InvoiceStateResult> {
    return InvoicesController.stateOf(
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

  private static stateOf(invoice: InvoiceState): InvoiceStateResult {
    return { invoiceId: invoice.id, status: invoice.status };
  }
}
