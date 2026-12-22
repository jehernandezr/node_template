import {
  JobScheduleKind,
  type Clock,
  type JobLock,
  DurationMs,
} from '@platform/kernel';
import {
  Eventually,
  FixedClock,
  FixedRandomSource,
} from '@platform/kernel/test-utils';
import { AlarmDimension, AlarmMetric, LogLevel } from '@platform/observability';
import {
  InMemoryMetrics,
  RecordingAlarmMetrics,
  RecordingLogger,
} from '@platform/observability/test-utils';
import { SchedulingErrorCode } from '../errors/scheduling-error-code.enum.ts';
import { InProcessJobLock } from '../locks/in-process-job-lock.ts';
import { InMemoryJobRunLog } from '../in-memory-job-run-log.ts';
import { JobRunner } from '../job-runner.ts';
import { JobTrigger } from '../job-trigger.enum.ts';
import {
  JobRunResult,
  SchedulingMetric,
  SchedulingMetricAttribute,
} from '../scheduling-metric.enum.ts';
import { RecordingJob, RecordingJobBehavior } from './utils/index.ts';

const START = new FixedClock().now();
const HUNG_JOB = RecordingJobBehavior.HangUntilAborted;

interface RunnerFixture {
  readonly runner: JobRunner;
  readonly metrics: InMemoryMetrics;
  readonly logger: RecordingLogger;
  readonly alarms: RecordingAlarmMetrics;
  readonly runLog: InMemoryJobRunLog;
}

describe('JobRunner', () => {
  const runners: JobRunner[] = [];

  afterEach(async () => {
    jest.useRealTimers();
    await Promise.all(runners.splice(0).map((runner) => runner.stop(0)));
  });

  const createRunner = (
    options: { clock?: Clock; lock?: JobLock } = {},
  ): RunnerFixture => {
    const clock = options.clock ?? new FixedClock(START);
    const random = new FixedRandomSource([0.5], 1);
    const metrics = new InMemoryMetrics();
    const logger = new RecordingLogger();
    const lock = options.lock ?? new InProcessJobLock(clock, random);
    const alarms = new RecordingAlarmMetrics();
    const runLog = new InMemoryJobRunLog();
    const runner = new JobRunner(
      clock,
      random,
      lock,
      logger,
      metrics,
      alarms,
      runLog,
    );
    runners.push(runner);
    return { runner, metrics, logger, alarms, runLog };
  };

  it('reports whether it arms timers of its own between start and stop', async () => {
    const { runner } = createRunner();

    const before = runner.isStarted();
    runner.start();
    const started = runner.isStarted();
    await runner.stop(0);

    expect([before, started, runner.isStarted()]).toEqual([false, true, false]);
  });

  describe('when a run fails', () => {
    it('counts ScheduledJobFailures with the job for a run that throws', async () => {
      const { runner, alarms } = createRunner();
      runner.register(
        new RecordingJob({
          name: 'billing.close-invoice-periods',
          behavior: RecordingJobBehavior.Fail,
        }),
      );

      await expect(
        runner.runNow('billing.close-invoice-periods'),
      ).rejects.toThrow('job failed');

      expect(alarms.counts).toEqual([AlarmMetric.ScheduledJobFailures]);
      expect(alarms.dimensions).toEqual([
        { [AlarmDimension.Job]: 'billing.close-invoice-periods' },
      ]);
    });

    it('counts ScheduledJobFailures once for a run that reports items it could not handle', async () => {
      const { runner, alarms } = createRunner();
      runner.register(
        new RecordingJob({
          name: 'notifications.retry-deliveries',
          behavior: RecordingJobBehavior.SkipTwoItems,
        }),
      );

      await runner.runNow('notifications.retry-deliveries');

      expect(alarms.counts).toEqual([AlarmMetric.ScheduledJobFailures]);
    });

    it('counts nothing for a run that handles every item', async () => {
      const { runner, alarms } = createRunner();
      runner.register(new RecordingJob({ name: 'quiet' }));

      await runner.runNow('quiet');

      expect(alarms.counts).toEqual([]);
    });
  });

  describe('when registering jobs', () => {
    it('rejects a second job with the same name as duplicate', () => {
      const { runner } = createRunner();
      runner.register(new RecordingJob({ name: 'job' }));
      expect(() => runner.register(new RecordingJob({ name: 'job' }))).toThrow(
        expect.objectContaining({ code: SchedulingErrorCode.DuplicateJob }),
      );
    });

    it.each([
      [
        'an interval of 0',
        new RecordingJob({
          name: 'job',
          schedule: { kind: JobScheduleKind.Interval, everyMs: 0 },
        }),
      ],
      ['a timeout of 0', new RecordingJob({ name: 'job', timeoutMs: 0 })],
    ])('rejects %s as an invalid schedule', (_description, job) => {
      const { runner } = createRunner();
      expect(() => runner.register(job)).toThrow(
        expect.objectContaining({ code: SchedulingErrorCode.InvalidSchedule }),
      );
    });

    it('rejects a cron that does not parse as an invalid cron', () => {
      const { runner } = createRunner();
      const job = new RecordingJob({
        name: 'job',
        schedule: { kind: JobScheduleKind.Cron, expression: 'bad' },
      });
      expect(() => runner.register(job)).toThrow(
        expect.objectContaining({
          code: SchedulingErrorCode.InvalidCronExpression,
        }),
      );
    });
  });

  describe('when a name is unknown', () => {
    it('rejects runNow and throws on trigger with the runner stopped', async () => {
      const { runner } = createRunner();
      await expect(runner.runNow('nope')).rejects.toMatchObject({
        code: SchedulingErrorCode.UnknownJob,
      });
      expect(() => runner.trigger('nope')).toThrow(
        expect.objectContaining({ code: SchedulingErrorCode.UnknownJob }),
      );
    });

    it('rejects runNow and throws on trigger with the runner started', async () => {
      const { runner } = createRunner();
      runner.start();
      await expect(runner.runNow('nope')).rejects.toMatchObject({
        code: SchedulingErrorCode.UnknownJob,
      });
      expect(() => runner.trigger('nope')).toThrow(
        expect.objectContaining({ code: SchedulingErrorCode.UnknownJob }),
      );
    });
  });

  describe('when running a job on demand', () => {
    it('runs the job once and waits for it', async () => {
      const { runner } = createRunner();
      const job = new RecordingJob({ name: 'job' });
      runner.register(job);
      await runner.runNow('job');
      expect(job.runs).toBe(1);
    });

    it('rejects with the job error and runs again on the next call', async () => {
      const { runner } = createRunner();
      const job = new RecordingJob({
        name: 'job',
        behavior: RecordingJobBehavior.Fail,
      });
      runner.register(job);
      await expect(runner.runNow('job')).rejects.toThrow('job failed');
      await expect(runner.runNow('job')).rejects.toThrow('job failed');
      expect(job.runs).toBe(2);
    });

    it('shares the run when called twice while it is in progress', async () => {
      const { runner } = createRunner();
      const job = new RecordingJob({ name: 'job', behavior: HUNG_JOB });
      runner.register(job);
      const first = runner.runNow('job');
      const second = runner.runNow('job');
      await Eventually.until(() => job.runs === 1);
      expect(job.runs).toBe(1);
      await runner.stop(0);
      await expect(first).rejects.toThrow();
      await expect(second).rejects.toThrow();
    });
  });

  describe('when an operator runs a job', () => {
    it('lists the registered jobs by name', () => {
      const { runner } = createRunner();
      runner.register(new RecordingJob({ name: 'job-b' }));
      runner.register(new RecordingJob({ name: 'job-a' }));
      expect(runner.jobs().map((job) => job.name)).toEqual(['job-a', 'job-b']);
    });

    it('starts the run without timers and keeps it as manual', async () => {
      const { runner, runLog } = createRunner();
      const job = new RecordingJob({ name: 'job' });
      runner.register(job);
      expect(runner.runManually('job')).toBe(true);
      await Eventually.until(() => job.runs === 1);
      await Eventually.until(
        async () => (await runLog.recent('job', 1)).length === 1,
      );
      const [run] = await runLog.recent('job', 1);
      expect(run.trigger).toBe(JobTrigger.Manual);
    });

    it('refuses while a run of the job is in progress', async () => {
      const { runner } = createRunner();
      const job = new RecordingJob({ name: 'job', behavior: HUNG_JOB });
      runner.register(job);
      expect(runner.runManually('job')).toBe(true);
      await Eventually.until(() => job.runs === 1);
      expect(runner.runManually('job')).toBe(false);
    });

    it('throws for an unknown job', () => {
      const { runner } = createRunner();
      expect(() => runner.runManually('nope')).toThrow(
        expect.objectContaining({ code: SchedulingErrorCode.UnknownJob }),
      );
    });
  });

  describe('when a job is exclusive', () => {
    it('does not run it in a second runner while the first one holds the lock', async () => {
      const clock = new FixedClock(START);
      const random = new FixedRandomSource([0.5], 1);
      const lock = new InProcessJobLock(clock, random);
      const first = createRunner({ clock, lock });
      const second = createRunner({ clock, lock });
      const jobFirst = new RecordingJob({
        name: 'exclusive',
        exclusive: true,
        behavior: HUNG_JOB,
      });
      const jobSecond = new RecordingJob({
        name: 'exclusive',
        exclusive: true,
        behavior: HUNG_JOB,
      });
      first.runner.register(jobFirst);
      second.runner.register(jobSecond);

      const firstRun = first.runner.runNow('exclusive');
      await Eventually.until(() => jobFirst.runs === 1);
      await second.runner.runNow('exclusive');
      expect(jobSecond.runs).toBe(0);
      expect(
        second.metrics.total(SchedulingMetric.Runs, {
          [SchedulingMetricAttribute.Result]: JobRunResult.Skipped,
        }),
      ).toBe(1);

      await first.runner.stop(0);
      expect(jobFirst.abortedRuns).toBe(1);
      await expect(firstRun).rejects.toThrow();

      const secondRun = second.runner.runNow('exclusive');
      await Eventually.until(() => jobSecond.runs === 1);
      await second.runner.stop(0);
      await expect(secondRun).rejects.toThrow();
    });

    it('keeps the lock of a run that outlives its timeout, so another runner never overlaps it', async () => {
      jest.useFakeTimers();
      const clock = new FixedClock();
      const lock = new InProcessJobLock(clock, new FixedRandomSource([0.5], 1));
      const first = createRunner({ clock, lock });
      const second = createRunner({ clock, lock });
      const stubborn = new RecordingJob({
        name: 'exclusive',
        exclusive: true,
        timeoutMs: 150,
        behavior: RecordingJobBehavior.WaitForRelease,
      });
      const other = new RecordingJob({ name: 'exclusive', exclusive: true });
      first.runner.register(stubborn);
      second.runner.register(other);

      const stubbornRun = first.runner.runNow('exclusive');
      const outcome = expect(stubbornRun).rejects.toThrow();
      await jest.advanceTimersByTimeAsync(1_000);
      await second.runner.runNow('exclusive');
      expect(stubborn.contexts[0]?.signal.aborted).toBe(true);
      expect(other.runs).toBe(0);

      stubborn.release();
      await outcome;
      await second.runner.runNow('exclusive');
      expect(other.runs).toBe(1);
    });
  });

  describe('when stopping', () => {
    it('lets a finished job complete without aborting it', async () => {
      const { runner } = createRunner();
      const job = new RecordingJob({ name: 'job' });
      runner.register(job);
      void runner.runNow('job');
      await runner.stop(1000);
      expect(job.contexts[0].signal.aborted).toBe(false);
    });

    it('waits for a run in progress that finishes within the grace period', async () => {
      const { runner, metrics } = createRunner();
      const job = new RecordingJob({
        name: 'job',
        behavior: RecordingJobBehavior.WaitForRelease,
      });
      runner.register(job);
      const run = runner.runNow('job');
      await Eventually.until(() => job.runs === 1);

      let stopResolved = false;
      const stopped = runner.stop(60_000).then(() => {
        stopResolved = true;
      });
      await new Promise((resolve) => setImmediate(resolve));
      expect(stopResolved).toBe(false);
      job.release();
      await stopped;

      await expect(run).resolves.toBeUndefined();
      expect(job.contexts[0].signal.aborted).toBe(false);
      expect(
        metrics.total(SchedulingMetric.Runs, {
          [SchedulingMetricAttribute.Result]: JobRunResult.Succeeded,
        }),
      ).toBe(1);
    });

    it('aborts a hung job once the grace period expires', async () => {
      const { runner } = createRunner();
      const job = new RecordingJob({ name: 'job', behavior: HUNG_JOB });
      runner.register(job);
      const run = runner.runNow('job');
      await Eventually.until(() => job.runs === 1);
      await runner.stop(10);
      expect(job.abortedRuns).toBe(1);
      await expect(run).rejects.toThrow();
    });

    it('returns within its hard limit when a job ignores the abort, and logs the job it abandons', async () => {
      jest.useFakeTimers();
      const { runner, logger } = createRunner();
      const job = new RecordingJob({
        name: 'stubborn',
        timeoutMs: 150,
        behavior: RecordingJobBehavior.WaitForRelease,
      });
      runner.register(job);
      const outcome = expect(runner.runNow('stubborn')).rejects.toThrow();
      await jest.advanceTimersByTimeAsync(1);

      let stopped = false;
      const stopping = runner.stop(100).then(() => {
        stopped = true;
      });
      await jest.advanceTimersByTimeAsync(199);
      expect(stopped).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      await stopping;

      expect(job.contexts[0]?.signal.aborted).toBe(true);
      expect(logger.entries).toContainEqual(
        expect.objectContaining({
          level: LogLevel.Warn,
          fields: expect.objectContaining({ job: 'stubborn' }),
        }),
      );
      await outcome;
      job.release();
    });

    it('resolves immediately when nothing is running', async () => {
      const { runner } = createRunner();
      runner.register(new RecordingJob({ name: 'job' }));
      await expect(runner.stop(1000)).resolves.toBeUndefined();
    });

    it('schedules no runs after stop with fake timers', async () => {
      jest.useFakeTimers();
      const { runner } = createRunner();
      const job = new RecordingJob({
        name: 'job',
        schedule: { kind: JobScheduleKind.Interval, everyMs: 100 },
      });
      runner.register(job);
      runner.start();
      await runner.stop(0);
      await jest.advanceTimersByTimeAsync(1000);
      expect(job.runs).toBe(0);
    });
  });

  describe('when triggering a job', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('runs once for two triggers in a row', async () => {
      const { runner } = createRunner();
      const job = new RecordingJob({ name: 'job' });
      runner.register(job);
      runner.start();
      runner.trigger('job');
      runner.trigger('job');
      await jest.advanceTimersByTimeAsync(1);
      expect(job.runs).toBe(1);
    });

    it('does not duplicate a run while the job is in progress', async () => {
      const { runner } = createRunner();
      const job = new RecordingJob({ name: 'job', behavior: HUNG_JOB });
      runner.register(job);
      runner.start();
      runner.trigger('job');
      await jest.advanceTimersByTimeAsync(1);
      expect(job.runs).toBe(1);
      runner.trigger('job');
      await jest.advanceTimersByTimeAsync(1);
      expect(job.runs).toBe(1);
    });

    it('runs nothing while the runner is not started', async () => {
      const { runner } = createRunner();
      const job = new RecordingJob({
        name: 'job',
        schedule: { kind: JobScheduleKind.Interval, everyMs: DurationMs.Hour },
      });
      runner.register(job);
      runner.trigger('job');
      await jest.advanceTimersByTimeAsync(DurationMs.Hour + 1);
      expect(job.runs).toBe(0);
    });
  });

  describe('when a job runs on its interval', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    const everyHundredMs = (behavior?: RecordingJobBehavior): RecordingJob =>
      new RecordingJob({
        name: 'job',
        behavior,
        schedule: { kind: JobScheduleKind.Interval, everyMs: 100 },
      });

    it('runs at each interval', async () => {
      const { runner } = createRunner();
      const job = everyHundredMs();
      runner.register(job);
      runner.start();
      await jest.advanceTimersByTimeAsync(350);
      expect(job.runs).toBe(3);
    });

    it('does not double the schedule when started twice', async () => {
      const { runner } = createRunner();
      const job = everyHundredMs();
      runner.register(job);
      runner.start();
      runner.start();
      await jest.advanceTimersByTimeAsync(350);
      expect(job.runs).toBe(3);
    });

    it('does not overlap a hung run with itself', async () => {
      const { runner } = createRunner();
      const job = everyHundredMs(HUNG_JOB);
      runner.register(job);
      runner.start();
      await jest.advanceTimersByTimeAsync(1000);
      expect(job.runs).toBe(1);
    });

    it('does not start another run while a run that ignores the abort outlives its timeout', async () => {
      const { runner, metrics } = createRunner();
      const job = new RecordingJob({
        name: 'job',
        behavior: RecordingJobBehavior.WaitForRelease,
        schedule: { kind: JobScheduleKind.Interval, everyMs: 100 },
        timeoutMs: 150,
      });
      runner.register(job);
      runner.start();

      await jest.advanceTimersByTimeAsync(1_000);

      expect(job.runs).toBe(1);
      expect(job.contexts[0]?.signal.aborted).toBe(true);
      expect(
        metrics.total(SchedulingMetric.Runs, {
          [SchedulingMetricAttribute.Result]: JobRunResult.Failed,
        }),
      ).toBe(1);

      job.release();
      await jest.advanceTimersByTimeAsync(150);
      expect(job.runs).toBe(2);
    });

    it('keeps the schedule after a failed run', async () => {
      const { runner } = createRunner();
      const job = everyHundredMs(RecordingJobBehavior.Fail);
      runner.register(job);
      runner.start();
      await jest.advanceTimersByTimeAsync(350);
      expect(job.runs).toBe(3);
    });

    it('starts a job registered after start at its first interval', async () => {
      const { runner } = createRunner();
      runner.start();
      const job = everyHundredMs();
      runner.register(job);
      await jest.advanceTimersByTimeAsync(100);
      expect(job.runs).toBe(1);
    });
  });

  describe('when a job runs on a cron', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('runs at the next minute boundary', async () => {
      const { runner } = createRunner({
        clock: new FixedClock(START),
      });
      const job = new RecordingJob({
        name: 'job',
        schedule: { kind: JobScheduleKind.Cron, expression: '*/1 * * * *' },
      });
      runner.register(job);
      runner.start();
      await jest.advanceTimersByTimeAsync(59_999);
      expect(job.runs).toBe(0);
      await jest.advanceTimersByTimeAsync(1);
      expect(job.runs).toBe(1);
    });
  });
});
