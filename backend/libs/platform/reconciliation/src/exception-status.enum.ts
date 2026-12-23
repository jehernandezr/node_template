/** Where a reconciliation exception stands. */
export enum ExceptionStatus {
  /** Waiting for someone to explain or fix it. */
  Open = 'open',
  /** Closed by a person with a note, or by a later run that matched the movement. */
  Resolved = 'resolved',
}
