import { PersistenceErrorCode } from '@platform/persistence';
import { FixedClock } from '@platform/kernel/test-utils';
import {
  LoginAttemptRetention,
  type LoginAttemptRetentionReport,
} from '../../ports/login-attempt-retention.ts';
import { RotateLoginAttemptPartitionsUseCase } from '../rotate-login-attempt-partitions.use-case.ts';

class FixedRetention extends LoginAttemptRetention {
  readonly calls: Date[] = [];

  constructor(private readonly report: LoginAttemptRetentionReport) {
    super();
  }

  override async maintain(now: Date): Promise<LoginAttemptRetentionReport> {
    this.calls.push(now);
    return this.report;
  }
}

describe('RotateLoginAttemptPartitionsUseCase', () => {
  const clock = new FixedClock();

  it('maintains the partitions with the current time', async () => {
    const retention = new FixedRetention({ dropped: [], failedShards: [] });

    await new RotateLoginAttemptPartitionsUseCase(retention, clock).execute();

    expect(retention.calls).toEqual([clock.now()]);
  });

  it('fails the run when a shard could not be maintained', async () => {
    const retention = new FixedRetention({
      dropped: [],
      failedShards: ['identity_shard_1'],
    });

    await expect(
      new RotateLoginAttemptPartitionsUseCase(retention, clock).execute(),
    ).rejects.toMatchObject({
      code: PersistenceErrorCode.QueryFailed,
      details: { shards: ['identity_shard_1'] },
    });
  });
});
