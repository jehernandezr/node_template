/** Where a long job is in its life. */
export enum LongJobStatus {
  /** Waiting for a worker, the first time or again after a failed or interrupted attempt. */
  Queued = 'queued',
  /** A worker runs it and keeps its heartbeat fresh. */
  Running = 'running',
  /** Its handler finished. */
  Succeeded = 'succeeded',
  /** Its handler failed on every attempt, or no handler takes its kind. */
  Failed = 'failed',
  /** Someone cancelled it before or while it ran. */
  Cancelled = 'cancelled',
}
