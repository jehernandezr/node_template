import type { JobContext } from '@platform/kernel';

/**
 * Runs the one-off jobs of one kind. A module declares it as a provider and `SchedulingModule` hands it to the
 * `OneOffJobDispatcher`; a failure is retried with backoff and the handler tolerates running again.
 */
export abstract class OneOffJobHandler<P = unknown> {
  /** Kind of job it runs, as `OneOffJobs.scheduleOnce` receives it. */
  abstract readonly kind: string;

  /**
   * Runs one job.
   * @param payload Data it was scheduled with.
   * @param context The run of the dispatcher, with its abort signal.
   */
  abstract handle(payload: P, context: JobContext): Promise<void>;
}
