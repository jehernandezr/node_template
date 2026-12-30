import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type Clock,
  type JobSchedule,
} from '@platform/kernel';
import type { AiInteractionLog } from './ai-interaction-log.ts';

/** Names of the `@platform/ai` scheduled jobs. */
export enum AiJob {
  InteractionRetention = 'ai.interaction-retention',
}

/**
 * Deletes the model calls kept longer than `retentionMs` ago, so the log only holds what audit and support need. Runs
 * every hour on one instance.
 */
export class AiInteractionRetentionJob extends ScheduledJob {
  /** How long a call is kept unless the service says otherwise: 90 days. */
  static readonly DEFAULT_RETENTION_MS = 90 * DurationMs.Day;

  readonly name = AiJob.InteractionRetention;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: DurationMs.Hour,
    jitterRatio: 0.1,
  };
  override readonly exclusive = true;

  constructor(
    private readonly log: AiInteractionLog,
    private readonly clock: Clock,
    private readonly retentionMs: number = AiInteractionRetentionJob.DEFAULT_RETENTION_MS,
  ) {
    super();
  }

  /** Deletes with `log.purgeCompleted(now - retentionMs)`. */
  override async run(): Promise<void> {
    await this.log.purgeCompleted(
      new Date(this.clock.now().getTime() - this.retentionMs),
    );
  }
}
