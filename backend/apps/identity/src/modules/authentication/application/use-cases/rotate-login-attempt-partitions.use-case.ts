import { Injectable } from '@nestjs/common';
import { Clock } from '@platform/kernel';
import { PersistenceError, PersistenceErrorCode } from '@platform/persistence';
import { LoginAttemptRetention } from '../../domain/ports/login-attempt-retention.js';

/**
 * Creates the monthly partitions of `login_attempts` before they are needed and drops those older than 12
 * months, in every shard.
 */
@Injectable()
export class RotateLoginAttemptPartitionsUseCase {
  constructor(
    private readonly retention: LoginAttemptRetention,
    private readonly clock: Clock,
  ) {}

  /**
   * Maintains the partitions of every shard at the current time.
   * @throws PersistenceError `QueryFailed` if any shard failed, so that the run is marked as failed and
   *   shows in the job metrics.
   */
  async execute(): Promise<void> {
    const report = await this.retention.maintain(this.clock.now());
    if (report.failedShards.length > 0) {
      throw new PersistenceError(
        PersistenceErrorCode.QueryFailed,
        'login_attempts partition maintenance failed in some shards',
        { details: { shards: [...report.failedShards] } },
      );
    }
  }
}
