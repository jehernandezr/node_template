import type {
  Clock,
  JobLock,
  RandomSource,
  ScheduledJob,
} from '@platform/kernel';
import type {
  AlarmMetricsPort,
  LoggerPort,
  MetricsPort,
} from '@platform/observability';
import { TimerScheduler } from '@platform/primitives';
import { DuplicateJobError } from './errors/duplicate-job.error.ts';
import { UnknownJobError } from './errors/unknown-job.error.ts';
import { JobExecution } from './job-execution.ts';
import type { JobRunLog } from './job-run-log.ts';
import { JobTrigger } from './job-trigger.enum.ts';
import { JobSchedulePlanner } from './job-schedule-planner.ts';

interface JobEntry {
  readonly job: ScheduledJob;
  /** Cancels the pending timer; `undefined` if there is none. */
  cancelTimer?: () => void;
  /** Run in progress, so two runs of the same job do not overlap in this process. */
  running?: Promise<void>;
}

/**
 * Runs the registered `ScheduledJob`s. In local mode it sets up a timer per
 * job; in external mode `start` is not called and something else invokes `runNow`. A
 * run never overlaps another run of the same job in this process, and the
 * next one is scheduled when the previous one ends.
 */
export class JobRunner {
  private readonly entries = new Map<string, JobEntry>();
  private readonly planner: JobSchedulePlanner;
  private readonly execution: JobExecution;
  private started = false;
  private shutdown = new AbortController();
  private abandon = new AbortController();

  /**
   * @param clock Time of the schedules and runs.
   * @param random Source of the jitter and run ids.
   * @param lock Lock of the exclusive jobs.
   * @param logger Logs the failures.
   * @param metrics Run counts and durations.
   * @param alarms The failure counter the service alarms on, when the process writes one.
   * @param runLog History of the runs.
   */
  constructor(
    clock: Clock,
    random: RandomSource,
    lock: JobLock,
    logger: LoggerPort,
    metrics: MetricsPort,
    alarms?: AlarmMetricsPort,
    runLog?: JobRunLog,
  ) {
    this.planner = new JobSchedulePlanner(clock, random);
    this.execution = new JobExecution(
      clock,
      random,
      lock,
      logger,
      metrics,
      alarms,
      runLog,
    );
  }

  /**
   * The registered jobs, by name.
   * @returns Each job with its schedule.
   */
  jobs(): readonly ScheduledJob[] {
    return [...this.entries.values()]
      .map((entry) => entry.job)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Starts a run an operator asked for, without waiting for it; the history marks it manual. Works whether or not
   * the runner arms timers of its own.
   * @param name Job to run.
   * @returns `false` if a run of the job is already in progress in this process.
   * @throws UnknownJobError if it is not registered.
   */
  runManually(name: string): boolean {
    const entry = this.entryFor(name);
    if (entry.running !== undefined) {
      return false;
    }
    this.run(entry, JobTrigger.Manual).catch(() => undefined);
    return true;
  }

  /**
   * Registers a job to be scheduled when the runner starts.
   * @param job Job to register.
   * @throws DuplicateJobError if the name is already registered.
   * @throws InvalidJobScheduleError or InvalidCronExpressionError if the schedule is not valid.
   */
  register(job: ScheduledJob): void {
    if (this.entries.has(job.name)) {
      throw new DuplicateJobError(job.name);
    }
    this.planner.validate(job);
    const entry: JobEntry = { job };
    this.entries.set(job.name, entry);
    if (this.started) {
      this.arm(entry, this.planner.delayMs(job));
    }
  }

  /**
   * Whether the runner arms timers of its own; when it does not, jobs run only through `runNow`.
   * @returns True between `start` and `stop`.
   */
  isStarted(): boolean {
    return this.started;
  }

  /** Sets up the timers of all jobs. Does nothing if it is already started. */
  start(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    this.shutdown = new AbortController();
    this.abandon = new AbortController();
    for (const entry of this.entries.values()) {
      this.arm(entry, this.planner.delayMs(entry.job));
    }
  }

  /**
   * Stops scheduling runs and waits for the ones in progress up to `graceMs`. If they are still running, aborts
   * their `signal` and waits up to `graceMs` more; a job that still has not returned is abandoned and logged,
   * so this call always returns within about twice `graceMs`.
   * @param graceMs Time to wait for running jobs, before and again after aborting them.
   */
  async stop(graceMs: number): Promise<void> {
    this.started = false;
    const pending: Promise<void>[] = [];
    for (const entry of this.entries.values()) {
      entry.cancelTimer?.();
      entry.cancelTimer = undefined;
      if (entry.running !== undefined) {
        pending.push(entry.running.catch(() => undefined));
      }
    }
    if (pending.length === 0) {
      return;
    }
    const settled = Promise.all(pending).then(() => undefined);
    if (await this.outlasts(settled, graceMs)) {
      this.shutdown.abort();
      if (await this.outlasts(settled, graceMs)) {
        this.abandon.abort();
      }
      await settled;
    }
  }

  /**
   * Runs the job now and waits for the result; if a run is already in progress, waits for that one.
   * @param name Job to run.
   * @throws UnknownJobError if it is not registered.
   * @throws The job error if the run fails.
   */
  async runNow(name: string): Promise<void> {
    return this.run(this.entryFor(name));
  }

  /**
   * Requests a run soon. Does nothing if the runner is not started or if the
   * job is already running.
   * @param name Job to run.
   * @throws UnknownJobError if it is not registered.
   */
  trigger(name: string): void {
    const entry = this.entryFor(name);
    if (!this.started || entry.running !== undefined) {
      return;
    }
    this.arm(entry, 0);
  }

  private entryFor(name: string): JobEntry {
    const entry = this.entries.get(name);
    if (entry === undefined) {
      throw new UnknownJobError(name);
    }
    return entry;
  }

  /**
   * Keeps the process alive: a worker that only runs jobs has nothing else holding it up.
   */
  private arm(entry: JobEntry, delayMs: number): void {
    entry.cancelTimer?.();
    entry.cancelTimer = TimerScheduler.arm(delayMs, () => {
      entry.cancelTimer = undefined;
      void this.tick(entry);
    });
  }

  /**
   * The failure is already in the log and the metrics; the next cycle continues.
   */
  private async tick(entry: JobEntry): Promise<void> {
    if (!this.started) {
      return;
    }
    try {
      await this.run(entry);
    } catch {}
    if (this.started && entry.cancelTimer === undefined) {
      this.arm(entry, this.planner.delayMs(entry.job));
    }
  }

  private async outlasts(work: Promise<void>, ms: number): Promise<boolean> {
    let cancel: () => void = () => undefined;
    const expired = new Promise<boolean>((resolve) => {
      cancel = TimerScheduler.armDetached(ms, () => resolve(true));
    });
    try {
      return await Promise.race([work.then(() => false), expired]);
    } finally {
      cancel();
    }
  }

  private run(
    entry: JobEntry,
    trigger: JobTrigger = JobTrigger.Schedule,
  ): Promise<void> {
    if (entry.running !== undefined) {
      return entry.running;
    }
    const running = this.execution
      .execute(
        entry.job,
        { shutdown: this.shutdown.signal, abandon: this.abandon.signal },
        trigger,
      )
      .then(() => undefined)
      .finally(() => {
        entry.running = undefined;
      });
    entry.running = running;
    return running;
  }
}
