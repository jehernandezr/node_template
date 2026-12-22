import { DurationMs } from '@platform/kernel';
import { ContainerRuntime, FixedClock } from '@platform/kernel/test-utils';
import {
  JobRunLog,
  JobRunResult,
  JobTrigger,
  type JobRunRecord,
} from '@platform/scheduling';
import { TypeOrmJobRunLog } from '../stores/typeorm-job-run-log.ts';
import { PlatformTestDatabase } from './utils/index.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);

const START = new FixedClock().now();

function runOf(
  runId: string,
  job: string,
  startedAt: Date,
  overrides: Partial<JobRunRecord> = {},
): JobRunRecord {
  return {
    runId,
    job,
    trigger: JobTrigger.Schedule,
    result: JobRunResult.Succeeded,
    startedAt,
    finishedAt: new Date(startedAt.getTime() + DurationMs.Minute),
    failedItems: 0,
    error: null,
    ...overrides,
  };
}

runtime.describeIfAvailable('TypeOrmJobRunLog over PostgreSQL', () => {
  const database = new PlatformTestDatabase();

  beforeAll(async () => {
    await database.start();
  });

  afterAll(async () => {
    await database.stop();
  });

  beforeEach(async () => {
    await database.truncateAll();
  });

  it('returns the runs of a job newest first, as they were kept', async () => {
    const log = new TypeOrmJobRunLog(
      database.catalogManagers,
      new FixedClock(START),
    );
    const failed = runOf(
      'run-2',
      'job-a',
      new Date(START.getTime() + DurationMs.Minute),
      {
        trigger: JobTrigger.Manual,
        result: JobRunResult.Failed,
        failedItems: 3,
        error: 'Error: boom',
      },
    );
    await log.record(runOf('run-1', 'job-a', START));
    await log.record(failed);
    await log.record(runOf('run-3', 'job-b', START));

    const runs = await log.recent('job-a', 10);

    expect(runs).toEqual([failed, runOf('run-1', 'job-a', START)]);
  });

  it('reads every job and honours the limit', async () => {
    const log = new TypeOrmJobRunLog(
      database.catalogManagers,
      new FixedClock(START),
    );
    await log.record(runOf('run-1', 'job-a', START));
    await log.record(
      runOf('run-2', 'job-b', new Date(START.getTime() + DurationMs.Minute)),
    );

    const runs = await log.recent(null, 1);

    expect(runs.map((run) => run.runId)).toEqual(['run-2']);
  });

  it('drops the runs older than the retention when it keeps a new one', async () => {
    const clock = new FixedClock(START);
    const log = new TypeOrmJobRunLog(database.catalogManagers, clock);
    await log.record(runOf('run-old', 'job-a', START));
    clock.advance((JobRunLog.RETENTION_DAYS + 1) * DurationMs.Day);

    await log.record(runOf('run-new', 'job-a', clock.now()));

    const runs = await log.recent(null, 10);
    expect(runs.map((run) => run.runId)).toEqual(['run-new']);
  });
});
