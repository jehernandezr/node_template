import {
  JobScheduleKind,
  ScheduledJob,
  type Clock,
  type IntervalJobSchedule,
  type PurgeableStore,
} from '@platform/kernel';

/** Names of the `@platform/internal-api` jobs. */
export enum InternalApiJob {
  ProcessedRpcRetention = 'internal-api.processed-call-retention',
}

/** Deletes from the idempotency store the results finished more than `retentionMs` ago. */
export class ProcessedRpcRetentionJob extends ScheduledJob {
  /** How long a stored result is kept: 7 days, longer than any reasonable retry. */
  static readonly DEFAULT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

  override readonly name: string = InternalApiJob.ProcessedRpcRetention;
  override readonly schedule: IntervalJobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: 60 * 60 * 1000,
    jitterRatio: 0.1,
  };
  override readonly exclusive = true;

  constructor(
    private readonly store: PurgeableStore,
    private readonly clock: Clock,
    private readonly retentionMs: number = ProcessedRpcRetentionJob.DEFAULT_RETENTION_MS,
  ) {
    super();
  }

  /** Deletes with `store.purgeCompleted(now - retentionMs)`. */
  override async run(): Promise<void> {
    await this.store.purgeCompleted(
      new Date(this.clock.now().getTime() - this.retentionMs),
    );
  }
}
