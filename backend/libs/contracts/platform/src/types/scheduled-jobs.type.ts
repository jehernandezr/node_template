import type {
  LongJobState,
  ScheduledJobRunResult,
  ScheduledJobRunStart,
  ScheduledJobScheduleKind,
  ScheduledJobTrigger,
} from '../enums/scheduled-job.enum.ts';

/** A finished run of a scheduled job, as the service keeps it. */
export interface ScheduledJobRun {
  runId: string;
  job: string;
  trigger: ScheduledJobTrigger;
  result: ScheduledJobRunResult;
  startedAt: string;
  finishedAt: string;
  /** Items the run could not handle and left for the next one. */
  failedItems: number;
  /** Name, code and message of the error of a failed run, `null` when it succeeded. */
  error: string | null;
}

/** A scheduled job of a service with its schedule and latest run. */
export interface ScheduledJob {
  name: string;
  scheduleKind: ScheduledJobScheduleKind;
  /** Milliseconds between runs of an interval job, `null` for a cron job. */
  everyMs: number | null;
  /** UTC cron expression of a cron job, `null` for an interval job. */
  cron: string | null;
  /** Whether one process at a time runs it. */
  exclusive: boolean;
  /** The latest kept run, `null` when it has none. */
  lastRun: ScheduledJobRun | null;
}

/** The scheduled jobs of a service, by name. */
export interface ScheduledJobList {
  jobs: ScheduledJob[];
}

/** A scheduled job of a service, by name. */
export interface ScheduledJobRef {
  job: string;
}

/** The latest runs of a scheduled job, newest first. */
export interface ScheduledJobRuns {
  job: string;
  runs: ScheduledJobRun[];
}

/** The answer to a manual run request. */
export interface ScheduledJobManualRun {
  job: string;
  start: ScheduledJobRunStart;
}

/** A long job of a service, without its payload or checkpoint, which may hold business data. */
export interface LongJob {
  jobId: string;
  kind: string;
  /** Business key that makes starting it idempotent, `null` without one. */
  key: string | null;
  state: LongJobState;
  /** Items done so far. */
  done: number;
  /** Items in all, `null` until the handler counts them. */
  total: number | null;
  /** Attempts started so far, the running one included. */
  attempts: number;
  /** A cancellation asked while it runs, not yet applied by its worker. */
  cancelRequested: boolean;
  /** Why the latest attempt failed, `null` when none did. */
  lastError: string | null;
  createdAt: string;
  heartbeatAt: string | null;
  finishedAt: string | null;
}

/** The latest long jobs of a service, newest first. */
export interface LongJobList {
  jobs: LongJob[];
}

/** A long job of a service, by id. */
export interface LongJobRef {
  jobId: string;
}

/** The answer to a cancellation: `false` when the job does not exist or already finished. */
export interface LongJobCancellation {
  jobId: string;
  cancelled: boolean;
}
