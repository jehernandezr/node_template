export enum JobScheduleKind {
  Interval = 'interval',
  Cron = 'cron',
}

export interface IntervalJobSchedule {
  readonly kind: JobScheduleKind.Interval;
  readonly everyMs: number;
  /** Fraction of `everyMs` randomly added or subtracted between runs. Defaults to 0. */
  readonly jitterRatio?: number;
}

export interface CronJobSchedule {
  /** UTC expression with 5 or 6 fields. */
  readonly kind: JobScheduleKind.Cron;
  readonly expression: string;
}

/** When a job runs: at a fixed interval or according to a cron expression. */
export type JobSchedule = IntervalJobSchedule | CronJobSchedule;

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

/**
 * Periodic work of a library or a service. It is run by the
 * `JobRunner` of `@platform/scheduling`; the owning library only declares the
 * class, without depending on the scheduler or on NestJS.
 */
export abstract class ScheduledJob {
  /** Value of an enum of the owning library, for example `MessagingJob.OutboxRelay`. */
  abstract readonly name: string;

  abstract readonly schedule: JobSchedule;

  /** `true`: only one process in the cluster runs it at a time, with `JobLock`. */
  readonly exclusive: boolean = false;

  /** Maximum duration of a run; when it runs out, its `signal` is aborted. */
  readonly timeoutMs: number = 60_000;

  /**
   * Runs one pass of the job; it must stop when `context.signal` aborts.
   * @param context Signal and deadline of the run.
   */
  abstract run(context: JobContext): Promise<void>;
}
