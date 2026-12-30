import type { MoneyAmount, Page } from '@contracts/platform';
import type { PlanFeature } from '@contracts/identity';
import type {
  Currency,
  InvoiceLineKind,
  InvoiceStatus,
  PlanPeriodicity,
  SubscriptionStatus,
  UsageMetric,
} from '../enums/billing.enum.ts';
import type { BillingPeriod, QuotaLimit } from './event.type.ts';

/** Catalog plan: price, billing interval, quotas and features. */
export interface Plan {
  id: string;
  name: string;
  price: MoneyAmount;
  periodicity: PlanPeriodicity;
  quotas: QuotaLimit[];
  features: PlanFeature[];
}

export interface PlanCatalog {
  items: Plan[];
}

/** Tenant subscription with its plan and the period it covers. */
export interface Subscription {
  id: string;
  plan: Plan;
  status: SubscriptionStatus;
  period: BillingPeriod;
}

/** Usage of a metric against its limit in the current period. */
export interface QuotaUsage {
  metric: UsageMetric;
  limit: number;
  used: number;
}

export interface UsageOverview {
  items: QuotaUsage[];
}

/** Invoice line of the fixed charge of the plan of the period. */
export interface PlanInvoiceLine {
  kind: InvoiceLineKind.Plan;
  /** Name of the plan charged. */
  planName: string;
  amount: MoneyAmount;
}

/** Invoice line of the adjustment of a plan change in the period. */
export interface PlanChangeInvoiceLine {
  kind: InvoiceLineKind.PlanChange;
  amount: MoneyAmount;
}

/** Invoice line of the units of a metric used in the period. */
export interface UsageInvoiceLine {
  kind: InvoiceLineKind.Usage;
  /** Metric charged. */
  metric: UsageMetric;
  /** Units of the metric charged. */
  quantity: number;
  amount: MoneyAmount;
}

/**
 * Invoice line: the plan charge, a plan change adjustment or metered usage, told apart by `kind`. It carries the
 * parameters of its text, not the text: the client renders it in the reader's language.
 */
export type InvoiceLine =
  PlanInvoiceLine | PlanChangeInvoiceLine | UsageInvoiceLine;

/** Full invoice with its lines. */
export interface Invoice {
  id: string;
  number: string;
  period: BillingPeriod;
  status: InvoiceStatus;
  currency: Currency;
  lines: InvoiceLine[];
  total: MoneyAmount;
}

/** Invoice without lines, for listings. */
export interface InvoiceSummary {
  id: string;
  number: string;
  period: BillingPeriod;
  status: InvoiceStatus;
  currency: Currency;
  total: MoneyAmount;
}

export type InvoicePage = Page<InvoiceSummary>;

/** Invoice as another service's synchronization sees it, with the issue and payment dates. */
export interface InvoiceChange extends InvoiceSummary {
  issuedAt: string;
  paidAt: string | null;
}

export type InvoiceChangePage = Page<InvoiceChange>;

/** Input of the RPC that pages a tenant's invoices. */
export interface ListInvoiceChangesInput {
  tenantId: string;
  limit?: number;
  after?: string;
}

/** Input to archive every invoice of a tenant before its company closes. */
export interface ArchiveTenantInvoicesInput {
  tenantId: string;
}

/** How many invoices the archive of a closing tenant stored. */
export interface ArchiveTenantInvoicesResult {
  archived: number;
}

/** Plan change of the tenant's subscription. */
export interface ChangePlanRequest {
  planId: string;
}

/** Filters and pagination of the invoice listing. */
export interface ListInvoicesRequest {
  status?: InvoiceStatus;
  limit?: number;
  after?: string;
}

export interface GetInvoiceRequest {
  invoiceId: string;
}

/** Input of the internal RPC that opens a tenant's billing account. */
export interface OpenBillingAccountInput {
  tenantId: string;
  ownerUserId: string;
}

/** Result of opening the account: the created subscription and its status. */
export interface BillingAccountResult {
  tenantId: string;
  subscriptionId: string;
  status: SubscriptionStatus;
}

export interface CloseBillingAccountInput {
  tenantId: string;
}

export interface BillingAccountClosed {
  tenantId: string;
}

export interface GetEntitlementsInput {
  tenantId: string;
}

/** Current features and quotas of a tenant. */
export interface Entitlements {
  tenantId: string;
  status: SubscriptionStatus;
  features: PlanFeature[];
  quotas: QuotaLimit[];
}

export interface CheckQuotaInput {
  tenantId: string;
  metric: UsageMetric;
  /** Quantity to consume; if omitted it is evaluated with one. */
  requested?: number;
}

/** Result of checking a quota before consuming it. */
export interface QuotaCheck {
  metric: UsageMetric;
  limit: number;
  used: number;
  allowed: boolean;
}

export interface MarkInvoicePaidInput {
  tenantId: string;
  invoiceId: string;
  paidAt: string;
  reference: string;
  /** What the provider charged: it must be the invoice total in its currency. */
  amount: MoneyAmount;
  /** Id of the attempt billing passed to the provider as idempotency key; without it, the payment did not originate in billing. */
  attemptId?: string;
}

/** One line of the provider settlement report: a charge it paid out, with the invoice number billing sent as reference. */
export interface SettlementLine {
  lineId: string;
  amount: MoneyAmount;
  settledAt: string;
  /** Merchant reference of the charge, `null` when the provider dropped it. */
  reference: string | null;
}

export interface ReconcilePaymentsInput {
  tenantId: string;
  /** Name of the run; calling it again with a later report closes the exceptions it now explains. */
  run: string;
  /** Start of the window of paid invoices to reconcile. */
  from: string;
  /** End of the window, inclusive. */
  to: string;
  lines: SettlementLine[];
}

/** What a reconciliation run matched and the exceptions it opened and closed. */
export interface ReconcilePaymentsResult {
  matched: number;
  unmatchedInvoices: number;
  unmatchedLines: number;
  opened: number;
  closed: number;
}

export interface MarkInvoiceFailedInput {
  tenantId: string;
  invoiceId: string;
  failedAt: string;
  reason?: string;
  /** Id of the attempt billing passed to the provider as idempotency key; without it, the charge did not originate in billing. */
  attemptId?: string;
}

/** Status of an invoice after marking it as paid or failed. */
export interface InvoiceStateResult {
  invoiceId: string;
  status: InvoiceStatus;
}

/** The billing of a tenant as the company console shows it: its subscription, the usage of its period and its open invoices. */
export interface TenantBillingSummary {
  tenantId: string;
  subscription: Subscription;
  /** Usage of each quota of the plan in the current period. */
  usage: QuotaUsage[];
  /** Issued or failed invoices, newest first, at most `BillingLimits.maxOpenInvoicesInSummary`. */
  openInvoices: InvoiceSummary[];
}
