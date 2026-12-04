/** What the scheduler hands to each run of a job. */
export interface JobContext {
  /** Aborts when `timeoutMs` runs out or the application shuts down. */
  readonly signal: AbortSignal;
  readonly startedAt: Date;
  /** Identifier of this run, to correlate logs and metrics. */
  readonly runId: string;
  /**
   * Reports one item the run could not handle and went past, so a job that isolates its items still raises the
   * failure alarm. Absent when nothing collects the reports.
   */
  readonly itemFailed?: () => void;
}
