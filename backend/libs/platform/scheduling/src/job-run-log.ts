import type { JobRunResult } from './scheduling-metric.enum.ts';
import type { JobTrigger } from './job-trigger.enum.ts';

/** One finished run of a job, as the history keeps it. */
export interface JobRunRecord {
  readonly runId: string;
  readonly job: string;
  readonly trigger: JobTrigger;
  /** `succeeded` or `failed`; a skipped run is not kept. */
  readonly result: JobRunResult;
  readonly startedAt: Date;
  readonly finishedAt: Date;
  /** Items the run could not handle and left for the next one. */
  readonly failedItems: number;
  /** Name, code and message of the error of a failed run. */
  readonly error: string | null;
}

/** The history of the job runs of a service. Writing it never fails a run. */
export abstract class JobRunLog {
  /** Days a run stays in the history. */
  static readonly RETENTION_DAYS = 30;

  /**
   * Keeps a finished run and drops the runs of the job older than the retention.
   * @param run Run to keep.
   */
  abstract record(run: JobRunRecord): Promise<void>;

  /**
   * The latest runs, newest first.
   * @param job Job to read, or `null` for every job.
   * @param limit Most runs returned.
   * @returns The runs.
   */
  abstract recent(
    job: string | null,
    limit: number,
  ): Promise<readonly JobRunRecord[]>;
}
