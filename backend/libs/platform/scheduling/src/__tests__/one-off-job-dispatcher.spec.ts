import { DurationMs, type JobContext } from '@platform/kernel';
import { FixedClock, FixedRandomSource } from '@platform/kernel/test-utils';
import { LogLevel } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';
import { InMemoryOneOffJobs } from '../in-memory-one-off-jobs.ts';
import { OneOffJobDispatcher } from '../one-off-job-dispatcher.ts';
import { OneOffJobStatus } from '../one-off-job-status.enum.ts';
import { OneOffJobs } from '../one-off-jobs.ts';
import { RecordingOneOffHandler } from './utils/index.ts';

const START = new FixedClock().now();

describe('OneOffJobDispatcher', () => {
  let clock: FixedClock;
  let jobs: InMemoryOneOffJobs;
  let logger: RecordingLogger;
  let dispatcher: OneOffJobDispatcher;
  let failedItems: number;

  const context = (): JobContext => ({
    signal: new AbortController().signal,
    startedAt: clock.now(),
    runId: 'run',
    itemFailed: () => {
      failedItems += 1;
    },
  });

  beforeEach(() => {
    clock = new FixedClock(START);
    jobs = new InMemoryOneOffJobs(new FixedRandomSource([0.5], 1));
    logger = new RecordingLogger();
    dispatcher = new OneOffJobDispatcher(jobs, clock, logger);
    failedItems = 0;
  });

  it('runs a job once it is due and marks it done', async () => {
    const handler = new RecordingOneOffHandler('reminder');
    dispatcher.register(handler);
    await jobs.scheduleOnce({
      kind: 'reminder',
      at: new Date(START.getTime() + DurationMs.Minute),
      payload: 'p',
    });

    await dispatcher.run(context());
    clock.advance(DurationMs.Minute);
    await dispatcher.run(context());

    expect(handler.payloads).toEqual(['p']);
    expect(jobs.all()[0]?.status).toBe(OneOffJobStatus.Done);
  });

  it('retries a failed job after a backoff', async () => {
    const handler = new RecordingOneOffHandler('reminder', 1);
    dispatcher.register(handler);
    await jobs.scheduleOnce({ kind: 'reminder', at: START, payload: 'p' });

    await dispatcher.run(context());
    await dispatcher.run(context());
    clock.advance(DurationMs.Minute);
    await dispatcher.run(context());

    expect(handler.payloads).toEqual(['p', 'p']);
    expect(jobs.all()[0]).toEqual(
      expect.objectContaining({
        status: OneOffJobStatus.Done,
        attempts: 1,
        lastError: 'Error: handler failed',
      }),
    );
  });

  it('gives a job up after the last attempt and reports it', async () => {
    dispatcher.register(
      new RecordingOneOffHandler('reminder', OneOffJobDispatcher.MAX_ATTEMPTS),
    );
    await jobs.scheduleOnce({ kind: 'reminder', at: START, payload: 'p' });

    for (
      let attempt = 0;
      attempt < OneOffJobDispatcher.MAX_ATTEMPTS;
      attempt++
    ) {
      await dispatcher.run(context());
      clock.advance(DurationMs.Hour);
    }

    expect(jobs.all()[0]?.status).toBe(OneOffJobStatus.Failed);
    expect(failedItems).toBe(1);
    expect(logger.entries.map((entry) => entry.level)).toContain(
      LogLevel.Error,
    );
  });

  it('fails a job whose kind has no handler', async () => {
    await jobs.scheduleOnce({ kind: 'unknown', at: START, payload: null });

    await dispatcher.run(context());

    expect(jobs.all()[0]).toEqual(
      expect.objectContaining({
        status: OneOffJobStatus.Failed,
        lastError: 'No handler for the kind unknown',
      }),
    );
  });

  it('purges the finished jobs after the retention', async () => {
    dispatcher.register(new RecordingOneOffHandler('reminder'));
    await jobs.scheduleOnce({ kind: 'reminder', at: START, payload: 'p' });
    await dispatcher.run(context());

    clock.advance((OneOffJobs.RETENTION_DAYS + 1) * DurationMs.Day);
    await dispatcher.run(context());

    expect(jobs.all()).toEqual([]);
  });
});

describe('InMemoryOneOffJobs', () => {
  const jobs = () => new InMemoryOneOffJobs(new FixedRandomSource([0.5], 1));

  it('moves the pending job with the same key instead of adding one', async () => {
    const store = jobs();
    const first = await store.scheduleOnce({
      kind: 'trial-end',
      at: START,
      payload: 1,
      key: 'tenant-1',
    });
    const later = new Date(START.getTime() + DurationMs.Day);

    const second = await store.scheduleOnce({
      kind: 'trial-end',
      at: later,
      payload: 2,
      key: 'tenant-1',
    });

    expect(second).toBe(first);
    expect(store.all()).toEqual([
      expect.objectContaining({ dueAt: later, payload: 2 }),
    ]);
  });

  it('cancels the pending job with the key', async () => {
    const store = jobs();
    await store.scheduleOnce({
      kind: 'trial-end',
      at: START,
      payload: 1,
      key: 'tenant-1',
    });

    await expect(store.cancel('tenant-1')).resolves.toBe(true);
    await expect(store.cancel('tenant-1')).resolves.toBe(false);
    expect(store.all()).toEqual([]);
  });
});
