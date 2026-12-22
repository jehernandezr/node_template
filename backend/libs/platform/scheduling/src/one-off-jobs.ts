import type { OneOffJobStatus } from './one-off-job-status.enum.ts';

/** A one-off job to schedule. */
export interface OneOffJobRequest {
  /** Kind of work; the `OneOffJobHandler` with this kind runs it. */
  readonly kind: string;
  /** When it is due. */
  readonly at: Date;
  /** Data the handler receives; it must survive JSON. */
  readonly payload: unknown;
  /**
   * Business key: scheduling again with the same key while the job is pending moves it to the new time and payload
   * instead of adding another, and `cancel` takes it.
   */
  readonly key?: string;
}

/** A one-off job as the store keeps it. */
export interface OneOffJobRecord {
  readonly jobId: string;
  readonly kind: string;
  readonly key: string | null;
  readonly payload: unknown;
  readonly dueAt: Date;
  /** Failed attempts so far. */
  readonly attempts: number;
  readonly status: OneOffJobStatus;
  readonly lastError: string | null;
}

/**
 * One-off jobs of a service: work that runs once at a given time, such as a reminder or the end of a trial, kept until
 * the `OneOffJobDispatcher` hands it to its handler. A job runs at least once and its handler tolerates running again.
 */
export abstract class OneOffJobs {
  /** Days a finished or failed job stays before it is purged. */
  static readonly RETENTION_DAYS = 30;

  /**
   * Schedules a job, or reschedules the pending one with the same key.
   * @param request Kind, time, payload and optional key.
   * @returns The id of the job.
   */
  abstract scheduleOnce(request: OneOffJobRequest): Promise<string>;

  /**
   * Cancels the pending job with the key.
   * @param key Business key it was scheduled with.
   * @returns `false` if no pending job has the key.
   */
  abstract cancel(key: string): Promise<boolean>;

  /**
   * The pending jobs due at a time, the oldest first.
   * @param now Time they are due at.
   * @param limit Most jobs returned.
   * @returns The jobs.
   */
  abstract due(now: Date, limit: number): Promise<readonly OneOffJobRecord[]>;

  /**
   * Marks a job done.
   * @param jobId Job that finished.
   * @param at When it finished.
   */
  abstract complete(jobId: string, at: Date): Promise<void>;

  /**
   * Records a failed attempt and moves the job to its next attempt.
   * @param jobId Job that failed.
   * @param error Name, code and message of the error.
   * @param retryAt When it runs again.
   */
  abstract retry(jobId: string, error: string, retryAt: Date): Promise<void>;

  /**
   * Marks a job failed for good.
   * @param jobId Job that failed.
   * @param error Name, code and message of the error.
   * @param at When it was given up.
   */
  abstract fail(jobId: string, error: string, at: Date): Promise<void>;

  /**
   * Deletes the done and failed jobs that finished before a time.
   * @param before Cutoff.
   */
  abstract purgeFinished(before: Date): Promise<void>;
}
