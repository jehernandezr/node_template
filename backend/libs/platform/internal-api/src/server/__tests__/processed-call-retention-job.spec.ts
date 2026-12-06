import { JobScheduleKind, DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { InternalApiJob } from '../internal-api-job.enum.ts';
import { ProcessedCallRetentionJob } from '../processed-call-retention-job.ts';
import { RecordingPurgeableStore } from './utils/recording-purgeable-store.ts';

describe('ProcessedCallRetentionJob', () => {
  it('run, default retention, purges before now minus seven days', async () => {
    const clock = new FixedClock(new Date('2026-01-10T00:00:00.000Z'));
    const store = new RecordingPurgeableStore();
    const job = new ProcessedCallRetentionJob(store, clock);

    await job.run();

    expect(store.purgedBefore).toEqual([new Date('2026-01-03T00:00:00.000Z')]);
    expect(ProcessedCallRetentionJob.DEFAULT_RETENTION_MS).toBe(
      7 * DurationMs.Day,
    );
  });

  it('run, configured retention, purges before now minus that retention', async () => {
    const clock = new FixedClock(new Date('2026-01-10T00:00:00.000Z'));
    const store = new RecordingPurgeableStore();
    const job = new ProcessedCallRetentionJob(store, clock, 2 * DurationMs.Day);

    await job.run();

    expect(store.purgedBefore).toEqual([new Date('2026-01-08T00:00:00.000Z')]);
  });

  it('name, job, is the processed call retention job', () => {
    const job = new ProcessedCallRetentionJob(
      new RecordingPurgeableStore(),
      new FixedClock(),
    );

    expect(job.name).toBe(InternalApiJob.ProcessedCallRetention);
  });

  it('exclusive, job, runs on one process of the cluster at a time', () => {
    const job = new ProcessedCallRetentionJob(
      new RecordingPurgeableStore(),
      new FixedClock(),
    );

    expect(job.exclusive).toBe(true);
  });

  it('schedule, job, runs every hour with a tenth of jitter', () => {
    const job = new ProcessedCallRetentionJob(
      new RecordingPurgeableStore(),
      new FixedClock(),
    );

    expect(job.schedule).toEqual({
      kind: JobScheduleKind.Interval,
      everyMs: 3_600_000,
      jitterRatio: 0.1,
    });
  });
});
