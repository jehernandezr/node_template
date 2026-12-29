import {
  Access,
  defineRoute,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { Permission, SessionGuardErrors } from '@contracts/identity';
import {
  BillingErrorCode,
  BillingRoute,
  BillingWebhookSource,
} from '../enums/identifiers.enum.ts';
import {
  ChangePlanRequestSchema,
  GetInvoiceRequestSchema,
  InvoicePageSchema,
  InvoiceSchema,
  InvoiceStateResultSchema,
  ListInvoicesRequestSchema,
  MarkInvoiceFailedInputSchema,
  MarkInvoicePaidInputSchema,
  PlanCatalogSchema,
  SubscriptionSchema,
  UsageOverviewSchema,
} from '../schemas/billing.schema.ts';

/** `GET /v1/billing/subscription`: current subscription of the tenant. */
export const GetSubscriptionRoute = defineRoute({
  id: BillingRoute.GetSubscription,
  method: HttpMethod.Get,
  path: '/v1/billing/subscription',
  response: SubscriptionSchema,
  errors: [...SessionGuardErrors, BillingErrorCode.SubscriptionNotFound],
  access: Access.authenticated({ permissions: [Permission.BillingRead] }),
  description: 'Gets the tenant subscription with its plan.',
});

/** `GET /v1/billing/usage`: usage of the current period against the plan limits. */
export const GetUsageRoute = defineRoute({
  id: BillingRoute.GetUsage,
  method: HttpMethod.Get,
  path: '/v1/billing/usage',
  response: UsageOverviewSchema,
  errors: [...SessionGuardErrors, BillingErrorCode.SubscriptionNotFound],
  access: Access.authenticated({ permissions: [Permission.BillingRead] }),
  description: 'Gets the current period usage of each metric with a quota.',
});

/** `GET /v1/billing/plans`: catalog of available plans. */
export const ListPlansRoute = defineRoute({
  id: BillingRoute.ListPlans,
  method: HttpMethod.Get,
  path: '/v1/billing/plans',
  response: PlanCatalogSchema,
  errors: [...SessionGuardErrors],
  access: Access.authenticated({ permissions: [Permission.BillingRead] }),
  description: 'Lists the catalog plans with their price and limits.',
});

/** `PUT /v1/billing/subscription/plan`: changes the subscription plan. */
export const ChangePlanRoute = defineRoute({
  id: BillingRoute.ChangePlan,
  method: HttpMethod.Put,
  path: '/v1/billing/subscription/plan',
  request: ChangePlanRequestSchema,
  response: SubscriptionSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.ValidationInvalidInput,
    BillingErrorCode.SubscriptionNotFound,
    BillingErrorCode.SubscriptionNotChangeable,
    BillingErrorCode.PlanNotAvailable,
    BillingErrorCode.PlanUsageExceedsLimit,
  ],
  access: Access.authenticated({ permissions: [Permission.BillingWrite] }),
  description: 'Changes the plan of the tenant subscription.',
});

/** `GET /v1/billing/invoices`: invoices of the tenant, newest first. */
export const ListInvoicesRoute = defineRoute({
  id: BillingRoute.ListInvoices,
  method: HttpMethod.Get,
  path: '/v1/billing/invoices',
  request: ListInvoicesRequestSchema,
  response: InvoicePageSchema,
  errors: [...SessionGuardErrors, PlatformErrorCode.ValidationInvalidInput],
  access: Access.authenticated({ permissions: [Permission.BillingRead] }),
  description: 'Lists the tenant invoices, with filter and pagination.',
});

/** `GET /v1/billing/invoices/{invoiceId}`: detail of an invoice with its lines. */
export const GetInvoiceRoute = defineRoute({
  id: BillingRoute.GetInvoice,
  method: HttpMethod.Get,
  path: '/v1/billing/invoices/{invoiceId}',
  request: GetInvoiceRequestSchema,
  response: InvoiceSchema,
  errors: [...SessionGuardErrors, BillingErrorCode.InvoiceNotFound],
  access: Access.authenticated({ permissions: [Permission.BillingRead] }),
  description: 'Gets an invoice with its lines.',
});

/**
 * `POST /v1/billing/payment-notices/paid`: the payment provider reports a charge it settled. Signed by the provider; the
 * amount must be the invoice total, and repeating the notice changes nothing.
 */
export const RecordPaymentPaidRoute = defineRoute({
  id: BillingRoute.RecordPaymentPaid,
  method: HttpMethod.Post,
  path: '/v1/billing/payment-notices/paid',
  request: MarkInvoicePaidInputSchema,
  response: InvoiceStateResultSchema,
  errors: [
    PlatformErrorCode.ValidationInvalidInput,
    BillingErrorCode.InvoiceNotFound,
    BillingErrorCode.InvoiceInvalidState,
    BillingErrorCode.InvoiceAmountMismatch,
  ],
  access: Access.signed(BillingWebhookSource.PaymentProvider),
  description:
    'Marks an invoice as paid with the provider reference and the amount charged, which must be its total.',
});

/**
 * `POST /v1/billing/payment-notices/failed`: the payment provider reports a declined charge. Signed by the provider;
 * repeating the notice does not use up a retry.
 */
export const RecordPaymentFailedRoute = defineRoute({
  id: BillingRoute.RecordPaymentFailed,
  method: HttpMethod.Post,
  path: '/v1/billing/payment-notices/failed',
  request: MarkInvoiceFailedInputSchema,
  response: InvoiceStateResultSchema,
  errors: [
    PlatformErrorCode.ValidationInvalidInput,
    BillingErrorCode.InvoiceNotFound,
    BillingErrorCode.InvoiceInvalidState,
  ],
  access: Access.signed(BillingWebhookSource.PaymentProvider),
  description: 'Marks an invoice as failed after a declined charge.',
});
