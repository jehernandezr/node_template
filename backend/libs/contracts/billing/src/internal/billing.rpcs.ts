import { Compensation, defineRpc } from '@contracts/platform';
import { BillingErrorCode, BillingRpc } from '../enums/identifiers.enum.ts';
import {
  BillingAccountClosedSchema,
  BillingAccountResultSchema,
  CheckQuotaInputSchema,
  CloseBillingAccountInputSchema,
  EntitlementsSchema,
  GetEntitlementsInputSchema,
  InvoiceChangePageSchema,
  InvoiceStateResultSchema,
  ListInvoiceChangesInputSchema,
  MarkInvoiceFailedInputSchema,
  MarkInvoicePaidInputSchema,
  OpenBillingAccountInputSchema,
  QuotaCheckSchema,
  ReconcilePaymentsInputSchema,
  ReconcilePaymentsResultSchema,
  TenantBillingSummarySchema,
} from '../schemas/billing.schema.ts';

/**
 * Opens the billing account of a new tenant. Its reversal is closing the
 * account, so the saga does not leave an orphan subscription.
 */
export const OpenAccountRpc = defineRpc({
  id: BillingRpc.OpenAccount,
  input: OpenBillingAccountInputSchema,
  output: BillingAccountResultSchema,
  idempotent: true,
  compensatedBy: BillingRpc.CloseAccount,
  errors: [BillingErrorCode.PlanNotAvailable],
  timeoutMs: 5000,
  description: 'Opens the billing account of a tenant with its subscription.',
});

/**
 * Closes the billing account. It only runs as compensation for the opening:
 * with no invoice issued it deletes the subscription and there is nothing to restore.
 */
export const CloseAccountRpc = defineRpc({
  id: BillingRpc.CloseAccount,
  input: CloseBillingAccountInputSchema,
  output: BillingAccountClosedSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as compensation of the opening: with no invoice issued it deletes the subscription and there is nothing to restore.',
  errors: [BillingErrorCode.InvoiceInvalidState],
  timeoutMs: 5000,
  description: 'Closes the billing account of a tenant.',
});

/** Reads the current features and quotas of a tenant. */
export const GetEntitlementsRpc = defineRpc({
  id: BillingRpc.GetEntitlements,
  input: GetEntitlementsInputSchema,
  output: EntitlementsSchema,
  idempotent: true,
  mutating: false,
  errors: [BillingErrorCode.SubscriptionNotFound],
  timeoutMs: 5000,
  description: 'Gets the active features and quotas of a tenant.',
});

/** Checks whether a tenant can consume a quantity of a metric. */
export const CheckQuotaRpc = defineRpc({
  id: BillingRpc.CheckQuota,
  input: CheckQuotaInputSchema,
  output: QuotaCheckSchema,
  idempotent: true,
  mutating: false,
  errors: [BillingErrorCode.SubscriptionNotFound],
  timeoutMs: 1000,
  description: 'Checks whether a tenant can consume an amount of a metric.',
});

/** Reads the billing of a tenant for the company console. */
export const SummarizeUsageRpc = defineRpc({
  id: BillingRpc.SummarizeUsage,
  input: GetEntitlementsInputSchema,
  output: TenantBillingSummarySchema,
  idempotent: true,
  mutating: false,
  errors: [BillingErrorCode.SubscriptionNotFound],
  timeoutMs: 5000,
  description:
    'Gets the subscription, the usage of the current period against each quota and the open invoices of a tenant.',
});

/**
 * Marks an invoice as paid. The payment happened outside billing; a mistake is
 * corrected with a note, not with a reversal.
 */
export const MarkInvoicePaidRpc = defineRpc({
  id: BillingRpc.MarkInvoicePaid,
  input: MarkInvoicePaidInputSchema,
  output: InvoiceStateResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'The payment happened outside billing; a mistake is fixed with a note, not with a reversal.',
  errors: [
    BillingErrorCode.InvoiceNotFound,
    BillingErrorCode.InvoiceInvalidState,
    BillingErrorCode.InvoiceAmountMismatch,
  ],
  timeoutMs: 5000,
  description:
    'Marks an invoice as paid with the provider reference and the amount charged, which must be its total.',
});

/**
 * Marks an invoice as failed. The charge failed outside billing; a mistake is
 * corrected with a note, not with a reversal.
 */
export const MarkInvoiceFailedRpc = defineRpc({
  id: BillingRpc.MarkInvoiceFailed,
  input: MarkInvoiceFailedInputSchema,
  output: InvoiceStateResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'The charge failed outside billing; a mistake is fixed with a note, not with a reversal.',
  errors: [
    BillingErrorCode.InvoiceNotFound,
    BillingErrorCode.InvoiceInvalidState,
  ],
  timeoutMs: 5000,
  description: 'Marks an invoice as failed after a declined charge.',
});

/** Pages a tenant's invoices, from newest to oldest, so another service can backfill its copy. */
export const ListInvoiceChangesRpc = defineRpc({
  id: BillingRpc.ListInvoiceChanges,
  input: ListInvoiceChangesInputSchema,
  output: InvoiceChangePageSchema,
  idempotent: true,
  mutating: false,
  timeoutMs: 5000,
  description:
    'Pages the invoices of a tenant with their issue and payment dates.',
});

/**
 * Reconciles the provider settlement report of a window against the invoices the tenant paid in it. What stays
 * unmatched becomes an exception an operator works from the backoffice.
 */
export const ReconcilePaymentsRpc = defineRpc({
  id: BillingRpc.ReconcilePayments,
  input: ReconcilePaymentsInputSchema,
  output: ReconcilePaymentsResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'A run only records exceptions and running it again with the same report changes nothing: there is nothing to undo.',
  timeoutMs: 5000,
  description:
    'Matches the settlement lines of a window with the invoices paid in it and keeps the rest as exceptions.',
});
