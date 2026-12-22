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
import type { LongJobContext, LongJobHandler } from './long-job-handler.ts';
import { LongJobStatus } from './long-job-status.enum.ts';
import {
  LongJobs,
  type LongJobProgress,
  type LongJobRecord,
} from './long-jobs.ts';
import { SchedulingJob } from './scheduling-job.enum.ts';

interface RunningJob {
  readonly controller: AbortController;
  cancelled: boolean;
  done: Promise<void>;
}

/**
 * Runs the long jobs in every worker. Each tick, every 10 seconds, refreshes the heartbeat of the jobs this process
 * runs, aborts those whose cancellation was asked, and claims new ones up to `concurrency`. A job runs outside the
 * tick, so it may last hours. A failed attempt goes back to the queue and resumes from its checkpoint, up to
 * `MAX_ATTEMPTS` attempts; a job whose worker died is claimed again once its heartbeat is `LongJobs.STALE_MS` old.
 */
export class LongJobRunner extends ScheduledJob {
  /** Attempts before a job is given up, interrupted ones included. */
  static readonly MAX_ATTEMPTS = 5;

  override readonly name: string = SchedulingJob.RunLongJobs;
  override readonly schedule: IntervalJobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: 10 * DurationMs.Second,
    jitterRatio: 0.1,
  };

  private readonly handlers = new Map<string, LongJobHandler>();
  private readonly running = new Map<string, RunningJob>();
  private stopping = false;

  /**
   * @param jobs Store of the long jobs.
   * @param clock Time of the heartbeats.
   * @param logger Log of the jobs given up.
   * @param concurrency Most jobs this process runs at once.
   */
  constructor(
    private readonly jobs: LongJobs,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
    private readonly concurrency = 1,
  ) {
    super();
  }

  /**
   * Adds the handler of a kind; a second handler of the same kind replaces the first.
   * @param handler Handler to add.
   */
  register(handler: LongJobHandler): void {
    this.handlers.set(handler.kind, handler);
  }

  /** Beats for the running jobs, aborts the cancelled ones, claims new ones and purges the finished. */
  override async run(context: JobContext): Promise<void> {
    if (this.stopping) {
      return;
    }
    const now = this.clock.now();
    if (this.running.size > 0) {
      const cancelled = await this.jobs.heartbeat(
        [...this.running.keys()],
        now,
      );
      for (const jobId of cancelled) {
        const job = this.running.get(jobId);
        if (job !== undefined) {
          job.cancelled = true;
          job.controller.abort();
        }
      }
    }
    while (
      this.running.size < this.concurrency &&
      !context.signal.aborted &&
      !this.stopping
    ) {
      const job = await this.jobs.claim(
        now,
        new Date(now.getTime() - LongJobs.STALE_MS),
      );
      if (job === null) {
        break;
      }
      this.launch(job);
    }
    await this.jobs.purgeFinished(
      new Date(now.getTime() - LongJobs.RETENTION_DAYS * DurationMs.Day),
    );
  }

  /**
   * Stops claiming, aborts the running jobs and waits for them to put themselves back in the queue.
   * @returns Resolves once every running job settled.
   */
  async stop(): Promise<void> {
    this.stopping = true;
    const running = [...this.running.values()];
    for (const job of running) {
      job.controller.abort();
    }
    await Promise.all(running.map((job) => job.done));
  }

  /**
   * Waits for the jobs this process runs now, for tests and for a one-shot worker.
   * @returns Resolves once they settled.
   */
  async idle(): Promise<void> {
    await Promise.all([...this.running.values()].map((job) => job.done));
  }

  private launch(job: LongJobRecord): void {
    const entry: RunningJob = {
      controller: new AbortController(),
      cancelled: false,
      done: Promise.resolve(),
    };
    this.running.set(job.jobId, entry);
    entry.done = this.execute(job, entry).finally(() => {
      this.running.delete(job.jobId);
    });
  }

  private async execute(job: LongJobRecord, entry: RunningJob): Promise<void> {
    const handler = this.handlers.get(job.kind);
    if (handler === undefined) {
      await this.giveUp(job, `No handler for the kind ${job.kind}`);
      return;
    }
    const context: LongJobContext = {
      jobId: job.jobId,
      attempt: job.attempts,
      checkpoint: job.checkpoint ?? null,
      signal: entry.controller.signal,
      report: (progress: LongJobProgress, checkpoint?: unknown) =>
        this.jobs.report(job.jobId, progress, checkpoint, this.clock.now()),
    };
    let failure: unknown = null;
    try {
      await handler.run(job.payload, context);
    } catch (error) {
      failure = error;
    }
    await this.settle(job, entry, failure);
  }

  private async settle(
    job: LongJobRecord,
    entry: RunningJob,
    failure: unknown,
  ): Promise<void> {
    const now = this.clock.now();
    if (entry.cancelled) {
      await this.jobs.finish(job.jobId, LongJobStatus.Cancelled, null, now);
      return;
    }
    if (this.stopping && entry.controller.signal.aborted) {
      await this.jobs.release(job.jobId, null);
      return;
    }
    if (failure === null) {
      await this.jobs.finish(job.jobId, LongJobStatus.Succeeded, null, now);
      return;
    }
    const text = LongJobRunner.describe(failure);
    if (job.attempts >= LongJobRunner.MAX_ATTEMPTS) {
      await this.giveUp(job, text);
      return;
    }
    await this.jobs.release(job.jobId, text);
  }

  private async giveUp(job: LongJobRecord, error: string): Promise<void> {
    await this.jobs.finish(
      job.jobId,
      LongJobStatus.Failed,
      error,
      this.clock.now(),
    );
    this.logger.error('A long job was given up', {
      jobId: job.jobId,
      kind: job.kind,
      attempts: job.attempts,
      error,
    });
  }

  private static describe(error: unknown): string {
    const described = ErrorDescriptor.describe(error);
    return [described.name, described.code, described.message]
      .filter((part) => part !== undefined)
      .join(': ');
  }
}
