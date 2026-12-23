/**
 * Where a payment stands. `Authorized` holds the funds until a capture; `Pending` waits for the customer or their bank;
 * `Approved` is paid (and may be partly refunded); `Refunded` is wholly returned.
 */
export enum IntentStatus {
  Pending = 'pending',
  Authorized = 'authorized',
  Approved = 'approved',
  Declined = 'declined',
  Voided = 'voided',
  Refunded = 'refunded',
  Error = 'error',
}
