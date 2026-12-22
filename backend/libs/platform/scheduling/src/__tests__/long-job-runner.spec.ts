import { DurationMs, type JobContext } from '@platform/kernel';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RecordingLogger } from '@platform/observability/test-utils';
import { InMemoryLongJobs } from '../in-memory-long-jobs.ts';
import { LongJobPlacement } from '../long-job-placement.enum.ts';
import { LongJobRunner } from '../long-job-runner.ts';
import { LongJobStatus } from '../long-job-status.enum.ts';
import { LongJobTasks } from '../long-job-tasks.ts';
import { LongJobs } from '../long-jobs.ts';
import {
  RecordingLongJobTasks,
  ScriptedLongJobHandler,
} from './utils/index.ts';

const START = new FixedClock().now();

describe('LongJobRunner', () => {
  let clock: FixedClock;
  let jobs: InMemoryLongJobs;
  let logger: RecordingLogger;

  const context = (): JobContext => ({
    signal: new AbortController().signal,
    startedAt: clock.now(),
    runId: 'run',
  });

  const runner = (concurrency = 1) =>
    new LongJobRunner(jobs, clock, logger, concurrency);

  const tick = async (worker: LongJobRunner) => {
    await worker.run(context());
    await worker.idle();
  };

  const gate = () => {
    let open: () => void = () => undefined;
    const opened = new Promise<void>((resolve) => {
      open = resolve;
    });
    return { open, opened };
  };

  const waitForAbort = (signal: AbortSignal) =>
    new Promise<void>((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('aborted')));
    });

  beforeEach(() => {
    clock = new FixedClock(START);
    jobs = new InMemoryLongJobs(new SequentialIdGenerator());
    logger = new RecordingLogger();
  });

  it('runs a job to the end with its progress and checkpoint', async () => {
    const worker = runner();
    worker.register(
      new ScriptedLongJobHandler('statement', async (_payload, job) => {
        await job.report({ done: 1, total: 2 }, 1);
        await job.report({ done: 2, total: 2 }, 2);
      }),
    );
    const jobId = await jobs.start({ kind: 'statement', payload: 'p' }, START);

    await tick(worker);

    expect(await jobs.find(jobId)).toMatchObject({
      status: LongJobStatus.Succeeded,
      progress: { done: 2, total: 2 },
      checkpoint: 2,
      attempts: 1,
      finishedAt: START,
    });
  });

  it('resumes a failed attempt from its last checkpoint', async () => {
    const worker = runner();
    const handler = new ScriptedLongJobHandler(
      'statement',
      async (_payload, job) => {
        if (job.attempt === 1) {
          await job.report({ done: 5, total: 10 }, 5);
          throw new Error('database gone');
        }
        await job.report({ done: 10, total: 10 }, 10);
      },
    );
    worker.register(handler);
    const jobId = await jobs.start({ kind: 'statement', payload: 'p' }, START);

    await tick(worker);
    expect(await jobs.find(jobId)).toMatchObject({
      status: LongJobStatus.Queued,
      lastError: 'Error: database gone',
    });
    await tick(worker);

    expect(handler.startedFrom).toEqual([null, 5]);
    expect((await jobs.find(jobId))?.status).toBe(LongJobStatus.Succeeded);
  });

  it('gives a job up after MAX_ATTEMPTS failed attempts', async () => {
    const worker = runner();
    worker.register(
      new ScriptedLongJobHandler('statement', () =>
        Promise.reject(new Error('broken')),
      ),
    );
    const jobId = await jobs.start({ kind: 'statement', payload: 'p' }, START);

    for (let attempt = 0; attempt < LongJobRunner.MAX_ATTEMPTS; attempt += 1) {
      await tick(worker);
    }

    expect(await jobs.find(jobId)).toMatchObject({
      status: LongJobStatus.Failed,
      attempts: LongJobRunner.MAX_ATTEMPTS,
    });
    expect(logger.entries.map((entry) => entry.message)).toContain(
      'A long job was given up',
    );
  });

  it('fails a job whose kind has no handler', async () => {
    const jobId = await jobs.start({ kind: 'unknown', payload: 'p' }, START);

    await tick(runner());

    expect(await jobs.find(jobId)).toMatchObject({
      status: LongJobStatus.Failed,
      lastError: 'No handler for the kind unknown',
    });
  });

  it('aborts a running job at the heartbeat after its cancellation', async () => {
    const worker = runner();
    const started = gate();
    worker.register(
      new ScriptedLongJobHandler('statement', async (_payload, job) => {
        started.open();
        await waitForAbort(job.signal);
      }),
    );
    const jobId = await jobs.start({ kind: 'statement', payload: 'p' }, START);
    await worker.run(context());
    await started.opened;

    expect(await jobs.cancel(jobId, START)).toBe(true);
    await tick(worker);

    expect((await jobs.find(jobId))?.status).toBe(LongJobStatus.Cancelled);
    expect(await jobs.cancel(jobId, START)).toBe(false);
  });

  it('cancels a queued job at once', async () => {
    const jobId = await jobs.start({ kind: 'statement', payload: 'p' }, START);

    await jobs.cancel(jobId, START);

    expect((await jobs.find(jobId))?.status).toBe(LongJobStatus.Cancelled);
    await expect(jobs.cancel('missing', START)).resolves.toBe(false);
  });

  it('puts its running jobs back in the queue when the worker stops', async () => {
    const worker = runner();
    const started = gate();
    worker.register(
      new ScriptedLongJobHandler('statement', async (_payload, job) => {
        await job.report({ done: 3, total: null }, 3);
        started.open();
        await waitForAbort(job.signal);
      }),
    );
    const jobId = await jobs.start({ kind: 'statement', payload: 'p' }, START);
    await worker.run(context());
    await started.opened;

    await worker.stop();
    await worker.run(context());

    expect(await jobs.find(jobId)).toMatchObject({
      status: LongJobStatus.Queued,
      checkpoint: 3,
      lastError: null,
    });
  });

  it('gives the job of a dead worker to another once its heartbeat is stale', async () => {
    const jobId = await jobs.start({ kind: 'statement', payload: 'p' }, START);
    await jobs.claim(START, new Date(START.getTime() - LongJobs.STALE_MS));
    const worker = runner();
    const handler = new ScriptedLongJobHandler('statement', () =>
      Promise.resolve(),
    );
    worker.register(handler);

    await tick(worker);
    expect(handler.startedFrom).toEqual([]);
    clock.advance(LongJobs.STALE_MS + DurationMs.Second);
    await tick(worker);

    expect(await jobs.find(jobId)).toMatchObject({
      status: LongJobStatus.Succeeded,
      attempts: 2,
    });
  });

  it('runs at most concurrency jobs at once, the oldest first', async () => {
    const worker = runner(2);
    const ran: string[] = [];
    worker.register(
      new ScriptedLongJobHandler('statement', (payload) => {
        ran.push(payload);
        return Promise.resolve();
      }),
    );
    for (const [offset, payload] of ['a', 'b', 'c'].entries()) {
      await jobs.start(
        { kind: 'statement', payload },
        new Date(START.getTime() + offset),
      );
    }

    await tick(worker);
    expect(ran).toEqual(['a', 'b']);
    await tick(worker);

    expect(ran).toEqual(['a', 'b', 'c']);
  });

  it('returns the open job of a key instead of starting another, and purges finished jobs', async () => {
    const worker = runner();
    worker.register(
      new ScriptedLongJobHandler('statement', () => Promise.resolve()),
    );
    const first = await jobs.start(
      { kind: 'statement', payload: 'p', key: 'nightly' },
      START,
    );

    expect(
      await jobs.start(
        { kind: 'statement', payload: 'q', key: 'nightly' },
        START,
      ),
    ).toBe(first);
    await tick(worker);
    expect(
      await jobs.start(
        { kind: 'statement', payload: 'q', key: 'nightly' },
        START,
      ),
    ).not.toBe(first);

    clock.advance(LongJobs.RETENTION_DAYS * DurationMs.Day + 1);
    await worker.run(context());
    expect(await jobs.find(first)).toBeNull();
  });

  describe('jobs placed in a task', () => {
    const taskJob = () =>
      jobs.start(
        { kind: 'transcode', payload: 'p', placement: LongJobPlacement.Task },
        START,
      );

    it('starts the task and gives it time to start instead of running the job', async () => {
      const tasks = new RecordingLongJobTasks();
      const handler = new ScriptedLongJobHandler('transcode', () =>
        Promise.resolve(),
      );
      const worker = new LongJobRunner(jobs, clock, logger, 1, tasks);
      worker.register(handler);
      const jobId = await taskJob();

      await tick(worker);

      expect(tasks.launched).toEqual([jobId]);
      expect(handler.startedFrom).toHaveLength(0);
      expect(await jobs.find(jobId)).toMatchObject({
        status: LongJobStatus.Running,
        attempts: 1,
        heartbeatAt: new Date(START.getTime() + LongJobTasks.START_MS),
      });
    });

    it('runs the job in the worker when there is nothing to start tasks', async () => {
      const handler = new ScriptedLongJobHandler('transcode', () =>
        Promise.resolve(),
      );
      const worker = runner();
      worker.register(handler);
      const jobId = await taskJob();

      await tick(worker);

      expect(handler.startedFrom).toHaveLength(1);
      expect((await jobs.find(jobId))?.status).toBe(LongJobStatus.Succeeded);
    });

    it('puts the job back in the queue when its task does not start', async () => {
      const worker = new LongJobRunner(
        jobs,
        clock,
        logger,
        1,
        new RecordingLongJobTasks(new Error('no capacity')),
      );
      const jobId = await taskJob();
      await taskJob();

      await tick(worker);

      expect(await jobs.find(jobId)).toMatchObject({
        status: LongJobStatus.Queued,
        attempts: 1,
        lastError: 'Error: no capacity',
      });
      expect(logger.entries.at(-1)?.message).toBe(
        'The task of a long job did not start',
      );
    });

    it('adopts the job in its task, keeps its heartbeat and runs it to the end', async () => {
      const tasks = new RecordingLongJobTasks();
      const jobId = await taskJob();
      await new LongJobRunner(jobs, clock, logger, 1, tasks).run(context());
      const inTask = runner();
      inTask.register(
        new ScriptedLongJobHandler('transcode', async (_payload, job) => {
          await job.report({ done: 1, total: 1 }, 1);
        }),
      );

      expect(await inTask.adopt(jobId, 1)).toBe(true);
      expect(await jobs.find(jobId)).toMatchObject({
        status: LongJobStatus.Succeeded,
        heartbeatAt: START,
        progress: { done: 1, total: 1 },
      });
    });

    it('does not adopt a job that is not running', async () => {
      const jobId = await taskJob();

      expect(await runner().adopt(jobId, 1)).toBe(false);
      expect(await runner().adopt('missing', 1)).toBe(false);
      expect((await jobs.find(jobId))?.status).toBe(LongJobStatus.Queued);
    });
  });

  it('gives up a job whose attempts kept stopping before they finished', async () => {
    const worker = runner();
    worker.register(
      new ScriptedLongJobHandler('statement', () => Promise.resolve()),
    );
    const jobId = await jobs.start({ kind: 'statement', payload: 'p' }, START);
    for (let attempt = 0; attempt < LongJobRunner.MAX_ATTEMPTS; attempt += 1) {
      await jobs.claim(START, START);
      await jobs.release(jobId, null);
    }

    await tick(worker);

    expect(await jobs.find(jobId)).toMatchObject({
      status: LongJobStatus.Failed,
      attempts: LongJobRunner.MAX_ATTEMPTS + 1,
      lastError: 'No attempt finished: its process kept stopping',
    });
  });
});
