import { DiscoveryService, ModulesContainer } from '@nestjs/core';
import { InstanceWrapper } from '@nestjs/core/injector/instance-wrapper.js';
import { JobScheduleKind } from '@platform/kernel';
import {
  Eventually,
  FixedClock,
  FixedRandomSource,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { InProcessJobLock } from '../../locks/in-process-job-lock.ts';
import { InMemoryLongJobs } from '../../in-memory-long-jobs.ts';
import { InMemoryOneOffJobs } from '../../in-memory-one-off-jobs.ts';
import { LongJobRunner } from '../../long-job-runner.ts';
import { JobRunner } from '../../job-runner.ts';
import { OneOffJobDispatcher } from '../../one-off-job-dispatcher.ts';
import { SchedulingMode } from '../../scheduling-mode.enum.ts';
import { SchedulingMetric } from '../../scheduling-metric.enum.ts';
import { JobLifecycle } from '../job-lifecycle.ts';
import type { SchedulingModuleOptions } from '../scheduling-module-options.ts';
import {
  RecordingJob,
  RecordingJobBehavior,
  RecordingOneOffHandler,
  ScriptedLongJobHandler,
} from '../../__tests__/utils/index.ts';
import {
  InMemoryMetrics,
  RecordingLogger,
} from '@platform/observability/test-utils';

const START = new FixedClock().now();

/** Discovery that lists the given instances as the providers of the application. */
class FakeDiscovery extends DiscoveryService {
  constructor(private readonly instances: readonly unknown[]) {
    super(new ModulesContainer());
  }

  override getProviders(): InstanceWrapper[] {
    return this.instances.map((instance) => new InstanceWrapper({ instance }));
  }
}

describe('JobLifecycle', () => {
  let clock: FixedClock;
  let logger: RecordingLogger;
  let metrics: InMemoryMetrics;
  let runner: JobRunner;
  let oneOffJobs: InMemoryOneOffJobs;
  let dispatcher: OneOffJobDispatcher;
  let longJobs: InMemoryLongJobs;
  let longRunner: LongJobRunner;

  beforeEach(() => {
    clock = new FixedClock(START);
    logger = new RecordingLogger();
    metrics = new InMemoryMetrics();
    const random = new FixedRandomSource([0.5], 1);
    runner = new JobRunner(
      clock,
      random,
      new InProcessJobLock(clock, random),
      logger,
      metrics,
    );
    oneOffJobs = new InMemoryOneOffJobs(random);
    dispatcher = new OneOffJobDispatcher(oneOffJobs, clock, logger);
    longJobs = new InMemoryLongJobs(new SequentialIdGenerator());
    longRunner = new LongJobRunner(longJobs, clock, logger);
  });

  afterEach(async () => {
    await runner.stop(0);
  });

  const lifecycleFor = (
    job: RecordingJob,
    options: Partial<SchedulingModuleOptions> = {},
  ): JobLifecycle => {
    const discovery = new FakeDiscovery([{ job }, {}, undefined, job]);
    return new JobLifecycle(discovery, runner, dispatcher, longRunner, options);
  };

  describe('when a module declares a one-off job handler', () => {
    it('hands it the due jobs of its kind', async () => {
      const handler = new RecordingOneOffHandler('reminder');
      new JobLifecycle(
        new FakeDiscovery([handler]),
        runner,
        dispatcher,
        longRunner,
        {
          mode: SchedulingMode.External,
        },
      ).onApplicationBootstrap();
      await oneOffJobs.scheduleOnce({
        kind: 'reminder',
        at: START,
        payload: { userId: 'u-1' },
      });

      await dispatcher.run({
        signal: new AbortController().signal,
        startedAt: START,
        runId: 'run-1',
      });

      expect(handler.payloads).toEqual([{ userId: 'u-1' }]);
    });
  });

  describe('when a module declares a long job handler', () => {
    it('hands it the queued jobs of its kind', async () => {
      const handler = new ScriptedLongJobHandler('statement', () =>
        Promise.resolve(),
      );
      new JobLifecycle(
        new FakeDiscovery([handler]),
        runner,
        dispatcher,
        longRunner,
        { mode: SchedulingMode.External },
      ).onApplicationBootstrap();
      await longJobs.start({ kind: 'statement', payload: 'p' }, START);

      await longRunner.run({
        signal: new AbortController().signal,
        startedAt: START,
        runId: 'run-1',
      });
      await longRunner.idle();

      expect(handler.startedFrom).toEqual([null]);
    });
  });

  describe('when the mode is External', () => {
    it('registers the job once without starting timers', async () => {
      const job = new RecordingJob({ name: 'job' });
      const lifecycle = new JobLifecycle(
        new FakeDiscovery([job, {}, undefined, job]),
        runner,
        dispatcher,
        longRunner,
        { mode: SchedulingMode.External },
      );
      lifecycle.onApplicationBootstrap();
      await runner.runNow(job.name);
      expect(job.runs).toBe(1);
      runner.trigger(job.name);
      expect(job.runs).toBe(1);
    });
  });

  describe('when the mode is the default InProcess', () => {
    it('starts the runner so a triggered job runs', async () => {
      const job = new RecordingJob({
        name: 'job',
        behavior: RecordingJobBehavior.HangUntilAborted,
      });
      const lifecycle = lifecycleFor(job);
      lifecycle.onApplicationBootstrap();
      runner.trigger(job.name);
      await Eventually.until(() => job.runs === 1);
      expect(job.runs).toBe(1);
    });

    it('aborts a hung job when the module is destroyed', async () => {
      const job = new RecordingJob({
        name: 'job',
        behavior: RecordingJobBehavior.HangUntilAborted,
      });
      const lifecycle = lifecycleFor(job, { shutdownGraceMs: 5 });
      lifecycle.onApplicationBootstrap();
      runner.trigger(job.name);
      await Eventually.until(() => job.runs === 1);
      await lifecycle.onModuleDestroy();
      expect(job.abortedRuns).toBe(1);
    });

    it('resolves destroy without aborting a finished job', async () => {
      const job = new RecordingJob({
        name: 'job',
        schedule: { kind: JobScheduleKind.Interval, everyMs: 3_600_000 },
      });
      const lifecycle = lifecycleFor(job);
      lifecycle.onApplicationBootstrap();
      void runner.runNow(job.name);
      await lifecycle.onModuleDestroy();
      expect(job.contexts[0].signal.aborted).toBe(false);
      expect(metrics.total(SchedulingMetric.Runs)).toBe(1);
    });
  });
});
