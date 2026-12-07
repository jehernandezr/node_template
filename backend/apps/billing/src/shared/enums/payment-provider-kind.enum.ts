/** Charge providers selected by `BILLING_PAYMENT_PROVIDER`. A real one replaces `none` when it lands. */
export enum PaymentProviderKind {
  Fake = 'fake',
  /** Never charges: every invoice stays issued. */
  None = 'none',
}
