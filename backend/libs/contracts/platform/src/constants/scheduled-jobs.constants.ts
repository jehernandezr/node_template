/** Limits and timeouts of the RPCs that list, read and start the scheduled jobs of a service. */
export const ScheduledJobLimits = {
  /** Most jobs one service lists. */
  maxJobs: 100,
  /** Most runs one read returns, newest first. */
  maxRuns: 50,
  /** Maximum length of a job name, run id or cron expression. */
  fieldMaxLength: 200,
  /** Maximum length of the error of a failed run; a longer one is cut. */
  errorMaxLength: 1_000,
  /** Timeout for listing the jobs or reading their runs. */
  readTimeoutMs: 3_000,
  /** Timeout for starting a run; the call does not wait for the run. */
  runTimeoutMs: 3_000,
} as const;
