import { DurationMs } from '@platform/kernel';
import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { OneOffJobStatus } from '@platform/scheduling';
import { OneOffJobEntity } from '../entities/one-off-job.entity.ts';
import { TypeOrmOneOffJobs } from '../stores/typeorm-one-off-jobs.ts';
import { PlatformTestDatabase } from './utils/index.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);

const START = new FixedClock().now();
const LATER = new Date(START.getTime() + DurationMs.Hour);

runtime.describeIfAvailable('TypeOrmOneOffJobs over PostgreSQL', () => {
  const database = new PlatformTestDatabase();
  let jobs: TypeOrmOneOffJobs;

  beforeAll(async () => {
    await database.start();
  });

  afterAll(async () => {
    await database.stop();
  });

  beforeEach(async () => {
    await database.truncateAll();
    jobs = new TypeOrmOneOffJobs(
      database.catalogManagers,
      new SequentialIdGenerator(),
    );
  });

  it('returns the due jobs, oldest first, with their payload', async () => {
    await jobs.scheduleOnce({ kind: 'b', at: LATER, payload: { n: 2 } });
    const first = await jobs.scheduleOnce({
      kind: 'a',
      at: START,
      payload: { n: 1 },
    });

    const due = await jobs.due(START, 10);

    expect(due).toEqual([
      {
        jobId: first,
        kind: 'a',
        key: null,
        payload: { n: 1 },
        dueAt: START,
        attempts: 0,
        status: OneOffJobStatus.Pending,
        lastError: null,
      },
    ]);
  });

  it('moves the pending job with the same key and cancels it by key', async () => {
    const first = await jobs.scheduleOnce({
      kind: 'trial-end',
      at: START,
      payload: 1,
      key: 'tenant-1',
    });
    const second = await jobs.scheduleOnce({
      kind: 'trial-end',
      at: LATER,
      payload: 2,
      key: 'tenant-1',
    });

    expect(second).toBe(first);
    await expect(jobs.due(START, 10)).resolves.toEqual([]);
    await expect(jobs.cancel('tenant-1')).resolves.toBe(true);
    await expect(jobs.due(LATER, 10)).resolves.toEqual([]);
  });

  it('counts a retry, finishes a job and purges it after the cutoff', async () => {
    const jobId = await jobs.scheduleOnce({ kind: 'a', at: START, payload: 1 });

    await jobs.retry(jobId, 'Error: boom', LATER);
    const [retried] = await jobs.due(LATER, 10);
    await jobs.complete(jobId, LATER);

    expect(retried).toEqual(
      expect.objectContaining({ attempts: 1, lastError: 'Error: boom' }),
    );
    await expect(jobs.due(LATER, 10)).resolves.toEqual([]);
    await jobs.purgeFinished(new Date(LATER.getTime() + 1));
    const left = await database.catalogManagers.readPrimary((manager) =>
      manager.count(OneOffJobEntity),
    );
    expect(left).toBe(0);
  });

  it('marks a job failed with its error', async () => {
    const jobId = await jobs.scheduleOnce({ kind: 'a', at: START, payload: 1 });

    await jobs.fail(jobId, 'No handler', START);

    await expect(jobs.due(LATER, 10)).resolves.toEqual([]);
  });
});
