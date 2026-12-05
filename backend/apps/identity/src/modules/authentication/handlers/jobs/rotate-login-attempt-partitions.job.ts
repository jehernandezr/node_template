import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { IdentityJob } from '../../../../shared/enums/identity-job.enum.js';
import { RotateLoginAttemptPartitionsUseCase } from '../../application/use-cases/rotate-login-attempt-partitions.use-case.js';

/**
 * Rotates the partitions of `login_attempts` daily: partitions are created months in advance, so a missed day does
 * not matter.
 */
@Injectable()
export class RotateLoginAttemptPartitionsJob extends ScheduledJob {
  readonly name = IdentityJob.RotateLoginAttemptPartitions;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Cron,
    expression: '30 3 * * *',
  };
  override readonly exclusive = true;

  constructor(private readonly rotate: RotateLoginAttemptPartitionsUseCase) {
    super();
  }

  /**
   * @throws PersistenceError `QueryFailed` if any shard failed, so that the run is marked as failed and
   *   shows in the job metrics.
   */
  override async run(): Promise<void> {
    await this.rotate.execute();
  }
}
