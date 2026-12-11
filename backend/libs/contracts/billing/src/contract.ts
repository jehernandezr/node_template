import {
  defineServiceContract,
  defineTenantDirectoryCalls,
  defineTenantDirectoryDescribeCall,
  defineTenantSagasCall,
  defineTenantMoveCalls,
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
  BillingCall,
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
} from './http/billing.routes.ts';
import {
  CheckQuotaCall,
  SummarizeUsageCall,
  CloseAccountCall,
  GetEntitlementsCall,
  ListInvoiceChangesCall,
  MarkInvoiceFailedCall,
  MarkInvoicePaidCall,
  OpenAccountCall,
} from './internal/billing.calls.ts';
import * as schemas from './schemas/index.ts';

/** The billing tenant move calls, with their exact type to register and call them. */
export const BillingTenantMoveCalls = defineTenantMoveCalls('billing');

/** The billing tenant directory describe call, with its exact type to register and call it. */
export const BillingTenantDirectoryDescribeCall =
  defineTenantDirectoryDescribeCall('billing');

/** The billing call that lists a tenant's unsettled sagas, with its exact type to register and call it. */
export const BillingTenantSagasCall = defineTenantSagasCall('billing');

/** The billing tenant directory calls, with their exact type to register and call them. */
export const BillingTenantDirectoryCalls =
  defineTenantDirectoryCalls('billing');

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
    BillingCall,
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
    InvoiceStateResult: schemas.InvoiceStateResultSchema,
    InvoiceChange: schemas.InvoiceChangeSchema,
    InvoiceChangePage: schemas.InvoiceChangePageSchema,
    ListInvoiceChangesInput: schemas.ListInvoiceChangesInputSchema,
  },
  routes: {
    getSubscription: GetSubscriptionRoute,
    getUsage: GetUsageRoute,
    listPlans: ListPlansRoute,
    changePlan: ChangePlanRoute,
    listInvoices: ListInvoicesRoute,
    getInvoice: GetInvoiceRoute,
  },
  calls: {
    openAccount: OpenAccountCall,
    closeAccount: CloseAccountCall,
    getEntitlements: GetEntitlementsCall,
    checkQuota: CheckQuotaCall,
    summarizeUsage: SummarizeUsageCall,
    markInvoicePaid: MarkInvoicePaidCall,
    markInvoiceFailed: MarkInvoiceFailedCall,
    listInvoiceChanges: ListInvoiceChangesCall,
    tenantMoveSync: BillingTenantMoveCalls.tenantMoveSync,
    tenantMoveFinalize: BillingTenantMoveCalls.tenantMoveFinalize,
    tenantMoveAbort: BillingTenantMoveCalls.tenantMoveAbort,
    tenantMovePoint: BillingTenantMoveCalls.tenantMovePoint,
    tenantMoveUnpoint: BillingTenantMoveCalls.tenantMoveUnpoint,
    tenantMoveReopen: BillingTenantMoveCalls.tenantMoveReopen,
    tenantMoveCleanup: BillingTenantMoveCalls.tenantMoveCleanup,
    tenantDirectoryDescribe: BillingTenantDirectoryDescribeCall,
    tenantSagas: BillingTenantSagasCall,
    tenantDirectoryPlace: BillingTenantDirectoryCalls.tenantDirectoryPlace,
    tenantDirectoryRemove: BillingTenantDirectoryCalls.tenantDirectoryRemove,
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
