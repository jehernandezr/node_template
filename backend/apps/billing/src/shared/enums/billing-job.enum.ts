/** Billing periodic jobs. */
export enum BillingJob {
  /** Closes expired periods: ends trials, issues invoices and requests their charge. */
  CloseInvoicePeriods = 'billing.close-invoice-periods',
  /** Suspends past-due subscriptions that exhausted `BILLING_GRACE_DAYS`. */
  AdvanceDunning = 'billing.advance-dunning',
  /** Archives the invoices of closed months under the lock accounting supports require. */
  ArchiveInvoiceMonths = 'billing.archive-invoice-months',
}
