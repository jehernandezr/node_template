/** How the fake provider responds to each charge (`BILLING_FAKE_PAYMENT_OUTCOME`). */
export enum FakePaymentOutcome {
  Approved = 'approved',
  Declined = 'declined',
  /** The charge stays pending: the result arrives later through a signed payment notice. */
  Pending = 'pending',
}
