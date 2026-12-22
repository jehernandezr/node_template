import { DurationMs } from '@platform/kernel';
import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  LongJobPlacement,
  LongJobStatus,
  LongJobs,
} from '@platform/scheduling';
import { TypeOrmLongJobs } from '../stores/typeorm-long-jobs.ts';
import { PlatformTestDatabase } from './utils/index.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);

const START = new FixedClock().now();
const STALE_BEFORE = new Date(START.getTime() - LongJobs.STALE_MS);
const later = (ms: number) => new Date(START.getTime() + ms);

runtime.describeIfAvailable('TypeOrmLongJobs over PostgreSQL', () => {
  const database = new PlatformTestDatabase();
  let jobs: TypeOrmLongJobs;

  beforeAll(async () => {
    await database.start();
  });

  afterAll(async () => {
    await database.stop();
  });

  beforeEach(async () => {
    await database.truncateAll();
    jobs = new TypeOrmLongJobs(
      database.catalogManagers,
      new SequentialIdGenerator(),
    );
  });

  it('queues a job and returns the open job of its key', async () => {
    const first = await jobs.start(
      { kind: 'statement', payload: { month: 12 }, key: 'nightly' },
      START,
    );

    expect(
      await jobs.start(
        { kind: 'statement', payload: {}, key: 'nightly' },
        START,
      ),
    ).toBe(first);
    expect(await jobs.find(first)).toEqual({
      jobId: first,
      kind: 'statement',
      key: 'nightly',
      payload: { month: 12 },
      placement: LongJobPlacement.Worker,
      status: LongJobStatus.Queued,
      progress: { done: 0, total: null },
      checkpoint: null,
      attempts: 0,
      cancelRequested: false,
      lastError: null,
      createdAt: START,
      heartbeatAt: null,
      finishedAt: null,
    });
  });

  it('keeps the placement a job asked for', async () => {
    const jobId = await jobs.start(
      { kind: 'export', payload: null, placement: LongJobPlacement.Task },
      START,
    );

    expect((await jobs.find(jobId))?.placement).toBe(LongJobPlacement.Task);
  });

  it('lists the latest jobs newest first, finished ones included', async () => {
    const oldest = await jobs.start({ kind: 'a', payload: 1 }, START);
    const middle = await jobs.start({ kind: 'b', payload: 2 }, later(1));
    const newest = await jobs.start({ kind: 'c', payload: 3 }, later(2));
    await jobs.cancel(middle, later(3));

    const recent = await jobs.recent(2);

    expect(recent.map((job) => job.jobId)).toEqual([newest, middle]);
    expect(recent[1]?.status).toBe(LongJobStatus.Cancelled);
    expect((await jobs.recent(10)).map((job) => job.jobId)).toEqual([
      newest,
      middle,
      oldest,
    ]);
  });

  it('hands each queued job to one claim only, the oldest first', async () => {
    const older = await jobs.start({ kind: 'a', payload: 1 }, START);
    const newer = await jobs.start({ kind: 'b', payload: 2 }, later(1));

    const claims = await Promise.all([
      jobs.claim(START, STALE_BEFORE),
      jobs.claim(START, STALE_BEFORE),
      jobs.claim(START, STALE_BEFORE),
    ]);

    expect(claims.map((job) => job?.jobId ?? null).sort()).toEqual(
      [older, newer, null].sort(),
    );
    expect(await jobs.find(older)).toMatchObject({
      status: LongJobStatus.Running,
      attempts: 1,
      heartbeatAt: START,
    });
  });

  it('keeps progress and checkpoint, and resumes from it after a release', async () => {
    const jobId = await jobs.start({ kind: 'a', payload: null }, START);
    await jobs.claim(START, STALE_BEFORE);

    await jobs.report(
      jobId,
      { done: 40, total: 100 },
      { account: 'acc-40' },
      later(5),
    );
    await jobs.report(jobId, { done: 41, total: 100 }, undefined, later(6));
    await jobs.release(jobId, 'Error: lost the connection');

    expect(await jobs.claim(later(7), STALE_BEFORE)).toMatchObject({
      jobId,
      progress: { done: 41, total: 100 },
      checkpoint: { account: 'acc-40' },
      attempts: 2,
      lastError: 'Error: lost the connection',
    });
  });

  it('claims again a running job whose heartbeat went stale', async () => {
    const jobId = await jobs.start({ kind: 'a', payload: null }, START);
    await jobs.claim(START, STALE_BEFORE);

    expect(await jobs.claim(later(1), STALE_BEFORE)).toBeNull();
    const now = later(LongJobs.STALE_MS + DurationMs.Second);
    expect(
      (await jobs.claim(now, new Date(now.getTime() - LongJobs.STALE_MS)))
        ?.jobId,
    ).toBe(jobId);
  });

  it('cancels a queued job at once and a running one at its heartbeat', async () => {
    const queued = await jobs.start({ kind: 'a', payload: null }, START);
    const running = await jobs.start({ kind: 'b', payload: null }, later(1));
    await jobs.cancel(queued, START);
    await jobs.claim(START, STALE_BEFORE);

    expect(await jobs.cancel(running, later(2))).toBe(true);
    expect(await jobs.heartbeat([running], later(3))).toEqual([running]);
    await jobs.finish(running, LongJobStatus.Cancelled, null, later(4));

    expect((await jobs.find(queued))?.status).toBe(LongJobStatus.Cancelled);
    expect(await jobs.find(running)).toMatchObject({
      status: LongJobStatus.Cancelled,
      heartbeatAt: later(3),
      finishedAt: later(4),
    });
    expect(await jobs.cancel(running, later(5))).toBe(false);
    expect(await jobs.cancel('missing', later(5))).toBe(false);
  });

  it('purges the jobs that finished before the cutoff', async () => {
    const old = await jobs.start({ kind: 'a', payload: null }, START);
    const recent = await jobs.start({ kind: 'b', payload: null }, START);
    await jobs.finish(old, LongJobStatus.Failed, 'Error: broken', START);
    await jobs.finish(recent, LongJobStatus.Succeeded, null, later(10));

    await jobs.purgeFinished(later(5));

    expect(await jobs.find(old)).toBeNull();
    expect((await jobs.find(recent))?.status).toBe(LongJobStatus.Succeeded);
  });
});
