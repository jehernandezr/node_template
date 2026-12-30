/** Error codes of the billing service. */
export enum BillingErrorCode {
  SubscriptionNotFound = 'BILLING.SUBSCRIPTION.NOT_FOUND',
  SubscriptionNotChangeable = 'BILLING.SUBSCRIPTION.NOT_CHANGEABLE',
  PlanNotAvailable = 'BILLING.PLAN.NOT_AVAILABLE',
  PlanUsageExceedsLimit = 'BILLING.PLAN.USAGE_EXCEEDS_LIMIT',
  InvoiceNotFound = 'BILLING.INVOICE.NOT_FOUND',
  InvoiceInvalidState = 'BILLING.INVOICE.INVALID_STATE',
  InvoiceAmountMismatch = 'BILLING.INVOICE.AMOUNT_MISMATCH',
  InvoiceArchivePending = 'BILLING.INVOICE.ARCHIVE_PENDING',
  QuotaExceeded = 'BILLING.QUOTA.EXCEEDED',
}

/** Identifiers of the billing public routes. */
export enum BillingRoute {
  GetSubscription = 'billing.subscription.get',
  GetUsage = 'billing.usage.get',
  ListPlans = 'billing.plan.list',
  ChangePlan = 'billing.subscription.change-plan',
  ListInvoices = 'billing.invoice.list',
  GetInvoice = 'billing.invoice.get',
  RecordPaymentPaid = 'billing.payment-notice.paid',
  RecordPaymentFailed = 'billing.payment-notice.failed',
}

/** Senders of the signed webhooks billing accepts. */
export enum BillingWebhookSource {
  PaymentProvider = 'payment-provider',
}

/** Identifiers of the billing internal RPCs. */
export enum BillingRpc {
  OpenAccount = 'billing.accounts.open.v1',
  CloseAccount = 'billing.accounts.close.v1',
  GetEntitlements = 'billing.entitlements.get.v1',
  CheckQuota = 'billing.quotas.check.v1',
  SummarizeUsage = 'billing.usage.summary.v1',
  ListInvoiceChanges = 'billing.invoices.list-changes.v1',
  TenantMoveSync = 'billing.tenant-move.sync.v1',
  TenantMoveFinalize = 'billing.tenant-move.finalize.v1',
  TenantMoveAbort = 'billing.tenant-move.abort.v1',
  TenantMovePoint = 'billing.tenant-move.point.v1',
  TenantMoveUnpoint = 'billing.tenant-move.unpoint.v1',
  TenantMoveReopen = 'billing.tenant-move.reopen.v1',
  TenantMoveCleanup = 'billing.tenant-move.cleanup.v1',
  TenantMoveErase = 'billing.tenant-move.erase.v1',
  TenantDirectoryDescribe = 'billing.tenant-directory.describe.v1',
  ScheduledJobsList = 'billing.jobs.list.v1',
  ScheduledJobRuns = 'billing.jobs.runs.v1',
  ScheduledJobRun = 'billing.jobs.run.v1',
  LongJobsList = 'billing.jobs.long-list.v1',
  LongJobCancel = 'billing.jobs.long-cancel.v1',
  FeatureFlagsList = 'billing.flags.list.v1',
  FeatureFlagPut = 'billing.flags.put.v1',
  FeatureFlagRemove = 'billing.flags.remove.v1',
  TenantDirectoryPlace = 'billing.tenant-directory.place.v1',
  TenantDirectoryRemove = 'billing.tenant-directory.remove.v1',
  ReconcilePayments = 'billing.payments.reconcile.v1',
  ArchiveTenantInvoices = 'billing.invoices.archive-tenant.v1',
  ReconciliationExceptionsList = 'billing.reconciliation.exceptions-list.v1',
  ReconciliationExceptionAssign = 'billing.reconciliation.exceptions-assign.v1',
  ReconciliationExceptionResolve = 'billing.reconciliation.exceptions-resolve.v1',
}

/** CloudEvents types of the events billing publishes. */
export enum BillingEvent {
  SubscriptionChanged = 'billing.subscription.changed.v1',
  SubscriptionSuspended = 'billing.subscription.suspended.v1',
  SubscriptionReactivated = 'billing.subscription.reactivated.v1',
  EntitlementsChanged = 'billing.entitlements.changed.v1',
  InvoiceIssued = 'billing.invoice.issued.v1',
  InvoicePaid = 'billing.invoice.paid.v1',
  InvoiceFailed = 'billing.invoice.failed.v1',
}

/** CloudEvents types of the commands billing handles. */
export enum BillingCommand {
  RecordUsage = 'billing.usage.record.v1',
}

/** Topics where billing publishes its events. */
export enum BillingTopic {
  Events = 'billing-events',
}

/** Queues billing consumes. */
export enum BillingQueue {
  Usage = 'billing-usage',
  Identity = 'billing-identity',
}
