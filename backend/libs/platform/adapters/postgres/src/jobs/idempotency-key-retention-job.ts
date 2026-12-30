import {
  JobScheduleKind,
  ScheduledJob,
  type Clock,
  type IntervalJobSchedule,
  type PurgeableStore,
} from '@platform/kernel';

/** Names of the `@platform/adapters-postgres` jobs. */
export enum PostgresPlatformJob {
  IdempotencyKeyRetention = 'postgres.idempotency-key-retention',
}

/**
 * Deletes from the shards' `idempotency_keys` the results finished more than `retentionMs` ago. The HTTP
 * `Idempotency-Key` replays live there, so a retry is answered from the stored response for one day.
 */
export class IdempotencyKeyRetentionJob extends ScheduledJob {
  /** How long a stored response is replayed: 24 hours, the usual window clients retry in. */
  static readonly DEFAULT_RETENTION_MS = 24 * 60 * 60 * 1000;

  override readonly name: string = PostgresPlatformJob.IdempotencyKeyRetention;
  override readonly schedule: IntervalJobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: 60 * 60 * 1000,
    jitterRatio: 0.1,
  };
  override readonly exclusive = true;

  constructor(
    private readonly store: PurgeableStore,
    private readonly clock: Clock,
    private readonly retentionMs: number = IdempotencyKeyRetentionJob.DEFAULT_RETENTION_MS,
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
