import { DurationMs } from '@platform/kernel';

/**
 * Starts the isolated task of a long job placed in `LongJobPlacement.Task`, such as an ECS task with more memory. The
 * task adopts the job with `LongJobRunner.adopt` and keeps its heartbeat; a task that dies leaves the job stale, and a
 * worker claims it again and starts another task.
 */
export abstract class LongJobTasks {
  /** Time a task has to start and send its first heartbeat before its job counts as stale. */
  static readonly START_MS = 8 * DurationMs.Minute;
  /** Variable through which the task learns the job it adopts. */
  static readonly JOB_VARIABLE = 'LONG_JOB_ID';

  /**
   * Starts the task of a job already claimed for it, without waiting for it to run.
   * @param jobId Id of the job the task adopts.
   */
  abstract launch(jobId: string): Promise<void>;
}
