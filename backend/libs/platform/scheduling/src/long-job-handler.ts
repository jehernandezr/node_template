import type { LongJobProgress } from './long-jobs.ts';

/** What a long job's handler receives besides its payload. */
export interface LongJobContext<C = unknown> {
  readonly jobId: string;
  /** Number of this attempt, from 1. */
  readonly attempt: number;
  /** The checkpoint the last attempt saved, or `null` on a fresh start. */
  readonly checkpoint: C | null;
  /** Aborts when the job is cancelled or its worker stops; the handler returns or throws soon after. */
  readonly signal: AbortSignal;
  /**
   * Saves how far the job is and, when given, where a new attempt resumes.
   * @param progress Items done and, once known, the total.
   * @param checkpoint Where to resume; omitted keeps the last one.
   */
  report(progress: LongJobProgress, checkpoint?: C): Promise<void>;
}

/**
 * Runs the long jobs of one kind. A module declares it as a provider and `SchedulingModule` hands it to the
 * `LongJobRunner`. A job may run again from its last checkpoint after a crash or a failure, so the work between two
 * checkpoints tolerates running twice.
 */
export abstract class LongJobHandler<P = unknown, C = unknown> {
  /** Kind of job it runs, as `LongJobs.start` receives it. */
  abstract readonly kind: string;

  /**
   * Runs one attempt of a job.
   * @param payload Data it was started with.
   * @param context Progress, checkpoint and abort signal of the attempt.
   */
  abstract run(payload: P, context: LongJobContext<C>): Promise<void>;
}
