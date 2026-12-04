import {
  defineServiceContract,
  defineTenantDirectoryOperations,
  defineTenantMoveOperations,
} from '@contracts/platform';
import {
  BillingLimits,
  UsageAggregation,
} from './constants/billing.constants.js';
import {
  Currency,
  InvoiceLineKind,
  InvoiceStatus,
  PlanPeriodicity,
  SubscriptionStatus,
  UsageAggregationKind,
  UsageMetric,
} from './enums/billing.enum.js';
import {
  BillingCommand,
  BillingErrorCode,
  BillingEvent,
  BillingOperation,
  BillingQueue,
  BillingRoute,
  BillingTopic,
} from './enums/identifiers.enum.js';
import { billingErrorCatalog } from './errors/billing-error-catalog.js';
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
} from './events/index.js';
import {
  ChangePlanRoute,
  GetInvoiceRoute,
  GetSubscriptionRoute,
  GetUsageRoute,
  ListInvoicesRoute,
  ListPlansRoute,
} from './http/billing.routes.js';
import {
  CheckQuotaOperation,
  CloseAccountOperation,
  GetEntitlementsOperation,
  ListInvoiceChangesOperation,
  MarkInvoiceFailedOperation,
  MarkInvoicePaidOperation,
  OpenAccountOperation,
} from './internal/billing.operations.js';
import * as schemas from './schemas/index.js';

/** The billing tenant move operations, with their exact type to register and call them. */
export const BillingTenantMoveOperations =
  defineTenantMoveOperations('billing');

/** The billing tenant directory operations, with their exact type to register and call them. */
export const BillingTenantDirectoryOperations =
  defineTenantDirectoryOperations('billing');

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
    BillingOperation,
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
  operations: {
    openAccount: OpenAccountOperation,
    closeAccount: CloseAccountOperation,
    getEntitlements: GetEntitlementsOperation,
    checkQuota: CheckQuotaOperation,
    markInvoicePaid: MarkInvoicePaidOperation,
    markInvoiceFailed: MarkInvoiceFailedOperation,
    listInvoiceChanges: ListInvoiceChangesOperation,
    tenantMoveSync: BillingTenantMoveOperations.tenantMoveSync,
    tenantMoveFinalize: BillingTenantMoveOperations.tenantMoveFinalize,
    tenantMoveAbort: BillingTenantMoveOperations.tenantMoveAbort,
    tenantMoveSwitch: BillingTenantMoveOperations.tenantMoveSwitch,
    tenantMoveCleanup: BillingTenantMoveOperations.tenantMoveCleanup,
    tenantDirectoryPlace: BillingTenantDirectoryOperations.tenantDirectoryPlace,
    tenantDirectoryRemove:
      BillingTenantDirectoryOperations.tenantDirectoryRemove,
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
