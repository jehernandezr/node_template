import type { FactoryProvider } from '@nestjs/common';
import {
  LongJobState,
  defineScheduledJobRpcs,
  defineServiceContract,
  ScheduledJobRunResult,
  ScheduledJobRunStart,
  ScheduledJobScheduleKind,
  ScheduledJobTrigger,
  type LongJobCancellation,
  type LongJobList,
  type ScheduledJobList,
  type ScheduledJobManualRun,
  type ScheduledJobRuns,
} from '@contracts/platform';
import type { HandlerResult } from '@platform/internal-api';
import { JobScheduleKind } from '@platform/kernel';
import {
  Eventually,
  FixedClock,
  FixedRandomSource,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  InMemoryMetrics,
  RecordingLogger,
} from '@platform/observability/test-utils';
import { RpcOutcomeKind } from '@platform/primitives';
import {
  InMemoryJobRunLog,
  InMemoryLongJobs,
  InProcessJobLock,
  JobRunner,
  JobRunResult,
  JobTrigger,
  LongJobStatus,
} from '@platform/scheduling';
import { ScheduledJobRpcsModule } from '../scheduled-job-rpcs.module.ts';
import { OutageProbeJob } from './utils/index.ts';

const START = new FixedClock().now();

interface JobRpcsHandler {
  list(): Promise<HandlerResult<ScheduledJobList>>;
  runs(input: { job: string }): Promise<HandlerResult<ScheduledJobRuns>>;
  run(input: { job: string }): Promise<HandlerResult<ScheduledJobManualRun>>;
  longList(): Promise<HandlerResult<LongJobList>>;
  longCancel(input: {
    jobId: string;
  }): Promise<HandlerResult<LongJobCancellation>>;
}

const contractWith = (jobs: boolean) =>
  defineServiceContract({
    service: 'probe',
    description: 'Test service.',
    rpcs: jobs ? { ...defineScheduledJobRpcs('probe') } : {},
  });

const valueOf = <T>(result: HandlerResult<T>): T => {
  if (result.outcome.kind !== RpcOutcomeKind.Success) {
    throw new Error(`unexpected outcome ${result.outcome.kind}`);
  }
  return result.outcome.value;
};

describe('ScheduledJobRpcsModule', () => {
  const setup = () => {
    const clock = new FixedClock(START);
    const random = new FixedRandomSource([0.5], 1);
    const runLog = new InMemoryJobRunLog();
    const runner = new JobRunner(
      clock,
      random,
      new InProcessJobLock(clock, random),
      new RecordingLogger(),
      new InMemoryMetrics(),
      undefined,
      runLog,
    );
    const job = new OutageProbeJob();
    runner.register(job);
    const [provider] = (ScheduledJobRpcsModule.forContract(contractWith(true))
      .providers ?? []) as FactoryProvider[];
    const longJobs = new InMemoryLongJobs(new SequentialIdGenerator());
    const handler = provider.useFactory(
      runner,
      runLog,
      longJobs,
      clock,
    ) as JobRpcsHandler;
    return { handler, runLog, job, longJobs };
  };

  it('registers nothing for a contract without the job calls', () => {
    expect(
      ScheduledJobRpcsModule.forContract(contractWith(false)).providers,
    ).toBeUndefined();
  });

  it('lists the jobs with their schedule and latest run', async () => {
    const { handler, runLog, job } = setup();
    await runLog.record({
      runId: 'abc',
      job: job.name,
      trigger: JobTrigger.Schedule,
      result: JobRunResult.Failed,
      startedAt: START,
      finishedAt: START,
      failedItems: 1,
      error: 'Error: boom',
    });

    const list = valueOf(await handler.list());

    expect(list.jobs).toEqual([
      {
        name: job.name,
        scheduleKind: ScheduledJobScheduleKind.Interval,
        everyMs:
          job.schedule.kind === JobScheduleKind.Interval
            ? job.schedule.everyMs
            : null,
        cron: null,
        exclusive: true,
        lastRun: {
          runId: 'abc',
          job: job.name,
          trigger: ScheduledJobTrigger.Schedule,
          result: ScheduledJobRunResult.Failed,
          startedAt: START.toISOString(),
          finishedAt: START.toISOString(),
          failedItems: 1,
          error: 'Error: boom',
        },
      },
    ]);
  });

  it('starts a manual run that the history keeps as manual', async () => {
    const { handler, job } = setup();

    const started = valueOf(await handler.run({ job: job.name }));
    await Eventually.until(() => job.runs === 1);
    await Eventually.until(
      async () =>
        valueOf(await handler.runs({ job: job.name })).runs.length > 0,
    );
    const runs = valueOf(await handler.runs({ job: job.name }));

    expect(started.start).toBe(ScheduledJobRunStart.Started);
    expect(runs.runs[0]?.trigger).toBe(ScheduledJobTrigger.Manual);
  });

  it('answers an unknown job without starting anything', async () => {
    const { handler } = setup();

    const answer = valueOf(await handler.run({ job: 'nope' }));

    expect(answer.start).toBe(ScheduledJobRunStart.UnknownJob);
  });

  it('lists the long jobs newest first, without their payload', async () => {
    const { handler, longJobs } = setup();
    const older = await longJobs.start(
      { kind: 'statement', payload: { account: 'private' }, key: 'nightly' },
      START,
    );
    const newer = await longJobs.start({ kind: 'export', payload: 1 }, START);

    const list = valueOf(await handler.longList());

    expect(list.jobs.map((job) => job.jobId)).toEqual([newer, older]);
    expect(list.jobs[1]).toEqual({
      jobId: older,
      kind: 'statement',
      key: 'nightly',
      state: LongJobState.Queued,
      done: 0,
      total: null,
      attempts: 0,
      cancelRequested: false,
      lastError: null,
      createdAt: START.toISOString(),
      heartbeatAt: null,
      finishedAt: null,
    });
  });

  it('cancels a queued long job and refuses a finished one', async () => {
    const { handler, longJobs } = setup();
    const jobId = await longJobs.start({ kind: 'export', payload: 1 }, START);

    const first = valueOf(await handler.longCancel({ jobId }));
    const again = valueOf(await handler.longCancel({ jobId }));

    expect(first).toEqual({ jobId, cancelled: true });
    expect(again).toEqual({ jobId, cancelled: false });
    expect((await longJobs.find(jobId))?.status).toBe(LongJobStatus.Cancelled);
  });
});
