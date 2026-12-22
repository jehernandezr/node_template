import { DurationMs } from '@platform/kernel';
import type { LongJobPlacement } from './long-job-placement.enum.ts';
import type { LongJobStatus } from './long-job-status.enum.ts';

/** A long job to start. */
export interface LongJobRequest {
  /** Kind of work; the `LongJobHandler` with this kind runs it. */
  readonly kind: string;
  /** Data the handler receives; it must survive JSON. */
  readonly payload: unknown;
  /** Business key: starting again with the key of a job still queued or running returns that job instead. */
  readonly key?: string;
  /** Where it runs; `Worker` when omitted. */
  readonly placement?: LongJobPlacement;
}

/** How far a job is: `done` of `total` items, `total` unknown until the handler counts them. */
export interface LongJobProgress {
  readonly done: number;
  readonly total: number | null;
}

/** A long job as the store keeps it. */
export interface LongJobRecord {
  readonly jobId: string;
  readonly kind: string;
  readonly key: string | null;
  readonly payload: unknown;
  readonly status: LongJobStatus;
  readonly placement: LongJobPlacement;
  readonly progress: LongJobProgress;
  /** The last checkpoint the handler saved, where a new attempt resumes. */
  readonly checkpoint: unknown;
  /** Attempts started so far, the running one included. */
  readonly attempts: number;
  /** A cancellation asked while it runs; the worker aborts it at its next heartbeat. */
  readonly cancelRequested: boolean;
  readonly lastError: string | null;
  readonly createdAt: Date;
  readonly heartbeatAt: Date | null;
  readonly finishedAt: Date | null;
}

/**
 * Long jobs of a service: work the application starts that lasts minutes or hours, such as a nightly batch or a
 * report, with progress, a checkpoint to resume from, and cancellation. The `LongJobRunner` of each worker claims them,
 * keeps their heartbeat and gives a job whose worker died to another one.
 */
export abstract class LongJobs {
  /** Days a finished job stays before it is purged. */
  static readonly RETENTION_DAYS = 30;
  /** A running job without a heartbeat for this long lost its worker and is claimed again. */
  static readonly STALE_MS = 2 * DurationMs.Minute;

  /**
   * Queues a job, or returns the queued or running job with the same key.
   * @param request Kind, payload and optional key.
   * @param at When it was asked.
   * @returns The id of the job.
   */
  abstract start(request: LongJobRequest, at: Date): Promise<string>;

  /**
   * Reads a job to show its status and progress, or to follow it after starting it.
   * @param jobId Id of the job.
   * @returns The job, or `null` if there is none or it was purged.
   */
  abstract find(jobId: string): Promise<LongJobRecord | null>;

  /**
   * Reads the latest jobs, whatever their status, for an operator to follow them.
   * @param limit Most jobs to return.
   * @returns The jobs, newest first by id, which is a UUIDv7.
   */
  abstract recent(limit: number): Promise<LongJobRecord[]>;

  /**
   * Cancels a job: a queued one at once, a running one at its worker's next heartbeat.
   * @param jobId Id of the job.
   * @param at When it was asked.
   * @returns `false` if the job does not exist or already finished.
   */
  abstract cancel(jobId: string, at: Date): Promise<boolean>;

  /**
   * Takes the oldest queued job, or a running one whose heartbeat is older than `staleBefore`, and marks it running
   * for a new attempt. Two workers never take the same job.
   * @param at Time of the claim, its first heartbeat.
   * @param staleBefore Heartbeats before this belong to a dead worker.
   * @returns The job, or `null` when there is nothing to run.
   */
  abstract claim(at: Date, staleBefore: Date): Promise<LongJobRecord | null>;

  /**
   * Saves the progress, and the checkpoint when given, of a running job, and refreshes its heartbeat.
   * @param jobId Id of the job.
   * @param progress How far it is.
   * @param checkpoint Where a new attempt resumes; `undefined` keeps the previous one.
   * @param at Time of the report.
   */
  abstract report(
    jobId: string,
    progress: LongJobProgress,
    checkpoint: unknown,
    at: Date,
  ): Promise<void>;

  /**
   * Refreshes the heartbeat of the running jobs of a worker.
   * @param jobIds Jobs the worker runs.
   * @param at Time of the heartbeat.
   * @returns The ids among them whose cancellation was asked.
   */
  abstract heartbeat(
    jobIds: readonly string[],
    at: Date,
  ): Promise<readonly string[]>;

  /**
   * Puts a running job back in the queue, to resume from its checkpoint.
   * @param jobId Id of the job.
   * @param error Why the attempt ended, or `null` when its worker stopped.
   */
  abstract release(jobId: string, error: string | null): Promise<void>;

  /**
   * Ends a job.
   * @param jobId Id of the job.
   * @param status `Succeeded`, `Failed` or `Cancelled`.
   * @param error Why it failed, or `null`.
   * @param at When it ended.
   */
  abstract finish(
    jobId: string,
    status: LongJobStatus,
    error: string | null,
    at: Date,
  ): Promise<void>;

  /**
   * Deletes the jobs that finished before a time.
   * @param before Cutoff.
   */
  abstract purgeFinished(before: Date): Promise<void>;
}
