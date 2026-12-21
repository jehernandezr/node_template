import type {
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
