/** Where a one-off job is in its life. */
export enum OneOffJobStatus {
  /** Waiting for its time, or for its next attempt after a failure. */
  Pending = 'pending',
  /** Its handler finished. */
  Done = 'done',
  /** Its handler failed on every attempt, or no handler takes its kind. */
  Failed = 'failed',
}
