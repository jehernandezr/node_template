import {
  defineServiceContract,
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineReconciliationRpcs,
  defineScheduledJobRpcs,
  defineFeatureFlagRpcs,
  defineTenantMoveRpcs,
} from '@contracts/platform';
import {
  BillingLimits,
  UsageAggregation,
} from './constants/billing.constants.ts';
import {
  Currency,
  InvoiceLineKind,
  InvoiceStatus,
  PlanPeriodicity,
  SubscriptionStatus,
  UsageAggregationKind,
  UsageMetric,
} from './enums/billing.enum.ts';
import {
  BillingCommand,
  BillingErrorCode,
  BillingEvent,
  BillingRpc,
  BillingQueue,
  BillingRoute,
  BillingTopic,
} from './enums/identifiers.enum.ts';
import { billingErrorCatalog } from './errors/billing-error-catalog.ts';
import {
  BillingEventsTopic,
  EntitlementsChangedEvent,
  IdentityEventsQueue,
  InvoiceFailedEvent,
  InvoiceIssuedEvent,
  InvoicePaidEvent,
  RecordUsageCommand,
  SubscriptionChangedEvent,
  SubscriptionReactivatedEvent,
  SubscriptionSuspendedEvent,
  UsageQueue,
} from './events/index.ts';
import {
  ChangePlanRoute,
  GetInvoiceRoute,
  GetSubscriptionRoute,
  GetUsageRoute,
  ListInvoicesRoute,
  ListPlansRoute,
  RecordPaymentFailedRoute,
  RecordPaymentPaidRoute,
} from './http/billing.routes.ts';
import {
  CheckQuotaRpc,
  SummarizeUsageRpc,
  CloseAccountRpc,
  GetEntitlementsRpc,
  ListInvoiceChangesRpc,
  ArchiveTenantInvoicesRpc,
  OpenAccountRpc,
  ReconcilePaymentsRpc,
} from './internal/billing.rpcs.ts';
import * as schemas from './schemas/index.ts';

/** The billing tenant move RPCs, with their exact type to register and call them. */
export const BillingTenantMoveRpcs = defineTenantMoveRpcs('billing');

/** The scheduled job RPCs of billing, with their exact type to register and call them. */
export const BillingScheduledJobRpcs = defineScheduledJobRpcs('billing');

/** The reconciliation exception RPCs of billing, with their exact type to register and call them. */
export const BillingReconciliationRpcs = defineReconciliationRpcs('billing');

/** The feature flag RPCs of billing, with their exact type to register and call them. */
export const BillingFeatureFlagRpcs = defineFeatureFlagRpcs('billing');

/** The billing tenant directory describe RPC, with its exact type to register and call it. */
export const BillingTenantDirectoryDescribeRpc =
  defineTenantDirectoryDescribeRpc('billing');

/** The billing tenant directory RPCs, with their exact type to register and call them. */
export const BillingTenantDirectoryRpcs = defineTenantDirectoryRpcs('billing');

/** Contract of the billing service: plans, subscriptions, usage, invoices, quotas and events. */
export const billingContract = defineServiceContract({
  service: 'billing',
  description:
    'Billing: plans, tenant subscription, usage metering, entitlements, quotas, invoices and delinquency.',
  enums: {
    SubscriptionStatus,
    InvoiceStatus,
    InvoiceLineKind,
    PlanPeriodicity,
    Currency,
    UsageMetric,
    UsageAggregationKind,
    BillingErrorCode,
    BillingRoute,
    BillingRpc,
    BillingEvent,
    BillingCommand,
    BillingTopic,
    BillingQueue,
  },
  constants: { BillingLimits, UsageAggregation },
  schemas: {
    UsageMetric: schemas.UsageMetricSchema,
    SubscriptionStatus: schemas.SubscriptionStatusSchema,
    InvoiceStatus: schemas.InvoiceStatusSchema,
    InvoiceLineKind: schemas.InvoiceLineKindSchema,
    PlanPeriodicity: schemas.PlanPeriodicitySchema,
    Currency: schemas.CurrencySchema,
    BillingPeriod: schemas.BillingPeriodSchema,
    QuotaLimit: schemas.QuotaLimitSchema,
    UsageRecord: schemas.UsageRecordSchema,
    RecordUsagePayload: schemas.RecordUsagePayloadSchema,
    SubscriptionChangedPayload: schemas.SubscriptionChangedPayloadSchema,
    SubscriptionSuspendedPayload: schemas.SubscriptionSuspendedPayloadSchema,
    SubscriptionReactivatedPayload:
      schemas.SubscriptionReactivatedPayloadSchema,
    EntitlementsChangedPayload: schemas.EntitlementsChangedPayloadSchema,
    InvoiceIssuedPayload: schemas.InvoiceIssuedPayloadSchema,
    InvoicePaidPayload: schemas.InvoicePaidPayloadSchema,
    InvoiceFailedPayload: schemas.InvoiceFailedPayloadSchema,
    Plan: schemas.PlanSchema,
    PlanCatalog: schemas.PlanCatalogSchema,
    Subscription: schemas.SubscriptionSchema,
    QuotaUsage: schemas.QuotaUsageSchema,
    UsageOverview: schemas.UsageOverviewSchema,
    TenantBillingSummary: schemas.TenantBillingSummarySchema,
    PlanInvoiceLine: schemas.PlanInvoiceLineSchema,
    PlanChangeInvoiceLine: schemas.PlanChangeInvoiceLineSchema,
    UsageInvoiceLine: schemas.UsageInvoiceLineSchema,
    InvoiceLine: schemas.InvoiceLineSchema,
    Invoice: schemas.InvoiceSchema,
    InvoiceSummary: schemas.InvoiceSummarySchema,
    InvoicePage: schemas.InvoicePageSchema,
    ChangePlanRequest: schemas.ChangePlanRequestSchema,
    ListInvoicesRequest: schemas.ListInvoicesRequestSchema,
    GetInvoiceRequest: schemas.GetInvoiceRequestSchema,
    OpenBillingAccountInput: schemas.OpenBillingAccountInputSchema,
    BillingAccountResult: schemas.BillingAccountResultSchema,
    CloseBillingAccountInput: schemas.CloseBillingAccountInputSchema,
    BillingAccountClosed: schemas.BillingAccountClosedSchema,
    GetEntitlementsInput: schemas.GetEntitlementsInputSchema,
    Entitlements: schemas.EntitlementsSchema,
    CheckQuotaInput: schemas.CheckQuotaInputSchema,
    QuotaCheck: schemas.QuotaCheckSchema,
    MarkInvoicePaidInput: schemas.MarkInvoicePaidInputSchema,
    MarkInvoiceFailedInput: schemas.MarkInvoiceFailedInputSchema,
    SettlementLine: schemas.SettlementLineSchema,
    ReconcilePaymentsInput: schemas.ReconcilePaymentsInputSchema,
    ReconcilePaymentsResult: schemas.ReconcilePaymentsResultSchema,
    InvoiceStateResult: schemas.InvoiceStateResultSchema,
    InvoiceChange: schemas.InvoiceChangeSchema,
    InvoiceChangePage: schemas.InvoiceChangePageSchema,
    ListInvoiceChangesInput: schemas.ListInvoiceChangesInputSchema,
    ArchiveTenantInvoicesInput: schemas.ArchiveTenantInvoicesInputSchema,
    ArchiveTenantInvoicesResult: schemas.ArchiveTenantInvoicesResultSchema,
  },
  routes: {
    getSubscription: GetSubscriptionRoute,
    getUsage: GetUsageRoute,
    listPlans: ListPlansRoute,
    changePlan: ChangePlanRoute,
    listInvoices: ListInvoicesRoute,
    getInvoice: GetInvoiceRoute,
    recordPaymentPaid: RecordPaymentPaidRoute,
    recordPaymentFailed: RecordPaymentFailedRoute,
  },
  rpcs: {
    openAccount: OpenAccountRpc,
    closeAccount: CloseAccountRpc,
    getEntitlements: GetEntitlementsRpc,
    checkQuota: CheckQuotaRpc,
    summarizeUsage: SummarizeUsageRpc,
    listInvoiceChanges: ListInvoiceChangesRpc,
    tenantMoveSync: BillingTenantMoveRpcs.tenantMoveSync,
    tenantMoveFinalize: BillingTenantMoveRpcs.tenantMoveFinalize,
    tenantMoveAbort: BillingTenantMoveRpcs.tenantMoveAbort,
    tenantMovePoint: BillingTenantMoveRpcs.tenantMovePoint,
    tenantMoveUnpoint: BillingTenantMoveRpcs.tenantMoveUnpoint,
    tenantMoveReopen: BillingTenantMoveRpcs.tenantMoveReopen,
    tenantMoveCleanup: BillingTenantMoveRpcs.tenantMoveCleanup,
    tenantMoveErase: BillingTenantMoveRpcs.tenantMoveErase,
    ...BillingScheduledJobRpcs,
    ...BillingFeatureFlagRpcs,
    reconcilePayments: ReconcilePaymentsRpc,
    archiveTenantInvoices: ArchiveTenantInvoicesRpc,
    ...BillingReconciliationRpcs,
    tenantDirectoryDescribe: BillingTenantDirectoryDescribeRpc,
    tenantDirectoryPlace: BillingTenantDirectoryRpcs.tenantDirectoryPlace,
    tenantDirectoryRemove: BillingTenantDirectoryRpcs.tenantDirectoryRemove,
  },
  events: {
    subscriptionChanged: SubscriptionChangedEvent,
    subscriptionSuspended: SubscriptionSuspendedEvent,
    subscriptionReactivated: SubscriptionReactivatedEvent,
    entitlementsChanged: EntitlementsChangedEvent,
    invoiceIssued: InvoiceIssuedEvent,
    invoicePaid: InvoicePaidEvent,
    invoiceFailed: InvoiceFailedEvent,
  },
  commands: { recordUsage: RecordUsageCommand },
  topics: { events: BillingEventsTopic },
  queues: { usage: UsageQueue, identityEvents: IdentityEventsQueue },
  errors: { BillingErrorCode: billingErrorCatalog },
});
