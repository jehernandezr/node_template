import { Injectable } from '@nestjs/common';
import {
  JobScheduleKind,
  ScheduledJob,
  type JobContext,
  type JobSchedule,
} from '@platform/kernel';
import { IdentityJob } from '../../../../shared/enums/identity-job.enum.js';
import { CleanUpTenantMovesUseCase } from '../../application/use-cases/clean-up-tenant-moves.use-case.js';

/** Runs the cleanup of the sources of finished tenant moves every hour, on one replica at a time. */
@Injectable()
export class TenantMoveCleanupJob extends ScheduledJob {
  private static readonly EVERY_MS = 60 * 60_000;

  readonly name = IdentityJob.CleanUpTenantMoves;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: TenantMoveCleanupJob.EVERY_MS,
  };
  override readonly exclusive = true;
  override readonly timeoutMs = 15 * 60_000;

  constructor(private readonly cleanUp: CleanUpTenantMovesUseCase) {
    super();
  }

  override async run(context: JobContext): Promise<void> {
    await this.cleanUp.execute(context.signal);
  }
}
