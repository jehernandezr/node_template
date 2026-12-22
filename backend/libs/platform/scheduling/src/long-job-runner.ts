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
import { TimerScheduler } from '@platform/primitives';
import type { LongJobContext, LongJobHandler } from './long-job-handler.ts';
import { LongJobPlacement } from './long-job-placement.enum.ts';
import { LongJobStatus } from './long-job-status.enum.ts';
import { LongJobTasks } from './long-job-tasks.ts';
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
 *
 * A job placed in `LongJobPlacement.Task` is not run here when there are `LongJobTasks`: the claim starts its task,
 * dates its heartbeat `LongJobTasks.START_MS` ahead so the task has time to start, and the task adopts it with
 * `adopt`. Without `LongJobTasks`, as in `local`, it runs in the worker like any other.
 */
export class LongJobRunner extends ScheduledJob {
  /** Attempts before a job is given up, interrupted ones included. */
  static readonly MAX_ATTEMPTS = 5;
  /** Most tasks one tick starts, so a burst of jobs does not start a burst of tasks at once. */
  static readonly MAX_TASK_LAUNCHES = 5;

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
   * @param tasks Starts the task of a job placed in a task, or `null` to run those jobs here.
   */
  constructor(
    private readonly jobs: LongJobs,
    private readonly clock: Clock,
    private readonly logger: LoggerPort,
    private readonly concurrency = 1,
    private readonly tasks: LongJobTasks | null = null,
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
    await this.beat(now);
    let launched = 0;
    while (
      this.running.size < this.concurrency &&
      launched < LongJobRunner.MAX_TASK_LAUNCHES &&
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
      if (job.attempts > LongJobRunner.MAX_ATTEMPTS) {
        await this.giveUp(
          job,
          'No attempt finished: its process kept stopping',
        );
      } else if (
        job.placement === LongJobPlacement.Task &&
        this.tasks !== null
      ) {
        if (!(await this.startTask(this.tasks, job, now))) {
          break;
        }
        launched += 1;
      } else {
        this.begin(job);
      }
    }
    await this.jobs.purgeFinished(
      new Date(now.getTime() - LongJobs.RETENTION_DAYS * DurationMs.Day),
    );
  }

  /**
   * Runs, in the task started for it, a job a worker claimed and placed in a task, and keeps its heartbeat until it
   * settles. Used by the entry point of that task, in a process whose scheduler does not tick.
   * @param jobId Id of the job.
   * @param beatEveryMs Time between heartbeats.
   * @returns `false` when the job is not running, because it was cancelled or finished before the task started.
   */
  async adopt(
    jobId: string,
    beatEveryMs: number = this.schedule.everyMs,
  ): Promise<boolean> {
    const job = await this.jobs.find(jobId);
    if (job === null || job.status !== LongJobStatus.Running) {
      return false;
    }
    const entry = this.begin(job);
    let settled = false;
    const done = entry.done.then(() => {
      settled = true;
    });
    await this.beat(this.clock.now());
    while (!settled) {
      let cancel: () => void = () => undefined;
      const pause = new Promise<void>((resolve) => {
        cancel = TimerScheduler.arm(beatEveryMs, resolve);
      });
      await Promise.race([done, pause]);
      cancel();
      if (!settled) {
        await this.beat(this.clock.now());
      }
    }
    return true;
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

  private async beat(now: Date): Promise<void> {
    if (this.running.size === 0) {
      return;
    }
    const cancelled = await this.jobs.heartbeat([...this.running.keys()], now);
    for (const jobId of cancelled) {
      const job = this.running.get(jobId);
      if (job !== undefined) {
        job.cancelled = true;
        job.controller.abort();
      }
    }
  }

  private async startTask(
    tasks: LongJobTasks,
    job: LongJobRecord,
    now: Date,
  ): Promise<boolean> {
    await this.jobs.heartbeat(
      [job.jobId],
      new Date(now.getTime() + LongJobTasks.START_MS),
    );
    try {
      await tasks.launch(job.jobId);
      return true;
    } catch (error) {
      await this.jobs.release(job.jobId, LongJobRunner.describe(error));
      this.logger.warn('The task of a long job did not start', {
        jobId: job.jobId,
        kind: job.kind,
        error: LongJobRunner.describe(error),
      });
      return false;
    }
  }

  private begin(job: LongJobRecord): RunningJob {
    const entry: RunningJob = {
      controller: new AbortController(),
      cancelled: false,
      done: Promise.resolve(),
    };
    this.running.set(job.jobId, entry);
    entry.done = this.execute(job, entry).finally(() => {
      this.running.delete(job.jobId);
    });
    return entry;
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
