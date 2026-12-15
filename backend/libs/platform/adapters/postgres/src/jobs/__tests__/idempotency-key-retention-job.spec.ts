import {
  FixedClock,
  RecordingPurgeableStore,
} from '@platform/kernel/test-utils';
import { IdempotencyKeyRetentionJob } from '../idempotency-key-retention-job.ts';

describe('IdempotencyKeyRetentionJob', () => {
  it('purges what finished more than a day ago', async () => {
    const clock = new FixedClock();
    const store = new RecordingPurgeableStore();

    await new IdempotencyKeyRetentionJob(store, clock).run();

    expect(store.purgedBefore).toEqual([
      new Date(
        clock.now().getTime() - IdempotencyKeyRetentionJob.DEFAULT_RETENTION_MS,
      ),
    ]);
  });
});
