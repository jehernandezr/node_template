/** Where a movement comes from. */
export enum MovementSide {
  /** The books of the service: payments captured, ledger entries, transfers sent. */
  Internal = 'internal',
  /** A statement from outside: a bank statement, a gateway settlement report, a rail's report. */
  External = 'external',
}
