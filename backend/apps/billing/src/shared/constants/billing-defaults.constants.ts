/** Billing defaults. Trial and grace days and the trial plan have none: they are a business decision. */
export const BillingDefaults = {
  invoiceSeries: 'FAC',
  pageSize: 20,
  /** Digits of an invoice sequence number: `FAC-000042`. */
  invoiceNumberDigits: 6,
} as const;
