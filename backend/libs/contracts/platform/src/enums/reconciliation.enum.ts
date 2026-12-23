/** The side of a reconciliation a movement comes from. */
export enum ReconciliationSide {
  /** The service's own records, such as payments or ledger entries. */
  Internal = 'internal',
  /** A statement from outside, such as a bank or payment provider report. */
  External = 'external',
}

/** Where an exception of a reconciliation is in its life. */
export enum ReconciliationExceptionState {
  Open = 'open',
  /** Resolved by an operator, or matched by a later run. */
  Resolved = 'resolved',
}
