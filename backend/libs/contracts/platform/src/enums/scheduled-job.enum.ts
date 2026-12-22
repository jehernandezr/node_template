/** How a scheduled job is planned: at a fixed interval or by a cron expression. */
export enum ScheduledJobScheduleKind {
  Interval = 'interval',
  Cron = 'cron',
}

/** What started a run of a scheduled job. */
export enum ScheduledJobTrigger {
  /** Its own schedule, or the external scheduler of the deployment. */
  Schedule = 'schedule',
  /** An operator from the backoffice. */
  Manual = 'manual',
}

/** How a kept run of a scheduled job ended. */
export enum ScheduledJobRunResult {
  Succeeded = 'succeeded',
  Failed = 'failed',
}

/** Where a long job of a service is in its life. */
export enum LongJobState {
  /** Waiting for a worker, the first time or again after an interrupted attempt. */
  Queued = 'queued',
  Running = 'running',
  Succeeded = 'succeeded',
  /** Its handler failed on every attempt, or no handler takes its kind. */
  Failed = 'failed',
  Cancelled = 'cancelled',
}

/** The answer to a manual run request. */
export enum ScheduledJobRunStart {
  Started = 'started',
  /** A run of the job is in progress in the process that answered. */
  AlreadyRunning = 'already_running',
  /** The service has no job with that name. */
  UnknownJob = 'unknown_job',
}
