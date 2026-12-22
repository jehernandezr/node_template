import {
  DurationMs,
  ErrorDescriptor,
  JobScheduleKind,
  ScheduledJob,
  type Clock,
  type IntervalJobSchedule,
  type JobContext,
} from '@platform/kernel';
import type { LoggerPort } from '@platform/observability';
import type { OneOffJobHandler } from './one-off-job-handler.ts';
import { OneOffJobs, type OneOffJobRecord } from './one-off-jobs.ts';
import { SchedulingJob } from './scheduling-job.enum.ts';

/**
 * Hands the due one-off jobs to the handler of their kind, every 30 seconds in one process at a time. A failed job is
 * retried after 1, 2, 4… minutes, up to one hour, and given up after `MAX_ATTEMPTS`; a kind without a handler fails at
 * once. The done and failed jobs are purged after `OneOffJobs.RETENTION_DAYS`.
 */
export class OneOffJobDispatcher extends ScheduledJob {
  /** Attempts before a job is given up. */
  static readonly MAX_ATTEMPTS = 5;
  /** Most jobs one run hands out. */
  static readonly BATCH = 100;

  override readonly name: string = SchedulingJob.DispatchOneOffJobs;
  override readonly schedule: IntervalJobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: 30 * DurationMs.Second,
    jitterRatio: 0.1,
  };
  override readonly exclusive = true;

  private readonly handlers = new Map<string, OneOffJobHandler>();

  /**
   * @param jobs Store of the one-off jobs.
   * @param clock Time the jobs are due at.
   * @param logger Log of the failed jobs.
   */
  constructor(
    private readonly jobs: OneOffJobs,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
  ) {
    super();
  }

  /**
   * Adds the handler of a kind; a second handler of the same kind replaces the first.
   * @param handler Handler to add.
   */
  register(handler: OneOffJobHandler): void {
    this.handlers.set(handler.kind, handler);
  }

  /** Hands out one batch of due jobs and purges the finished ones. */
  override async run(context: JobContext): Promise<void> {
    const due = await this.jobs.due(
      this.clock.now(),
      OneOffJobDispatcher.BATCH,
    );
    for (const job of due) {
      if (context.signal.aborted) {
        return;
      }
      await this.dispatch(job, context);
    }
    await this.jobs.purgeFinished(
      new Date(
        this.clock.now().getTime() - OneOffJobs.RETENTION_DAYS * DurationMs.Day,
      ),
    );
  }

  private async dispatch(
    job: OneOffJobRecord,
    context: JobContext,
  ): Promise<void> {
    const handler = this.handlers.get(job.kind);
    if (handler === undefined) {
      await this.giveUp(job, `No handler for the kind ${job.kind}`, context);
      return;
    }
    try {
      await handler.handle(job.payload, context);
      await this.jobs.complete(job.jobId, this.clock.now());
    } catch (error) {
      const described = ErrorDescriptor.describe(error);
      const text = [described.name, described.code, described.message]
        .filter((part) => part !== undefined)
        .join(': ');
      if (job.attempts + 1 >= OneOffJobDispatcher.MAX_ATTEMPTS) {
        await this.giveUp(job, text, context);
        return;
      }
      const backoff = Math.min(
        DurationMs.Minute * 2 ** job.attempts,
        DurationMs.Hour,
      );
      await this.jobs.retry(
        job.jobId,
        text,
        new Date(this.clock.now().getTime() + backoff),
      );
    }
  }

  private async giveUp(
    job: OneOffJobRecord,
    error: string,
    context: JobContext,
  ): Promise<void> {
    await this.jobs.fail(job.jobId, error, this.clock.now());
    context.itemFailed?.();
    this.logger.error('A one-off job was given up', {
      jobId: job.jobId,
      kind: job.kind,
      attempts: job.attempts + 1,
      error,
    });
  }
}
