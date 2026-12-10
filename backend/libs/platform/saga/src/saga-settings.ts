import { ProcessedCallRetentionJob } from '@platform/internal-api';
import { DurationMs, type RandomSource } from '@platform/kernel';
import { Backoff, BackoffStrategy, RetryPolicy } from '@platform/primitives';
import { SagaError, SagaErrorCode } from './saga-error.ts';
import { type SuspendPolicy } from './saga-instance.ts';

/**
 * Engine configuration with its defaults. The wait between
 * retries is exponential with equal jitter: after an outage, sagas
 * suspended at the same time do not retry at the same instants, and each wait
 * keeps at least half of the exponential.
 */
export class SagaSettings {
  static readonly DEFAULT_LEASE_MS = 30_000;
  static readonly DEFAULT_MAX_STEP_MS = 25_000;
  static readonly DEFAULT_MAX_SUSPEND_ATTEMPTS = 20;
  static readonly DEFAULT_MAX_SUSPEND_AGE_MS = DurationMs.Day;
  static readonly DEFAULT_RETENTION_MS = 30 * DurationMs.Day;
  static readonly DEFAULT_RECOVERY_BATCH_SIZE = 50;
  static readonly BACKOFF = new RetryPolicy(
    Backoff.MAX_ATTEMPT,
    1_000,
    60_000,
    BackoffStrategy.EqualJitter,
  );

  readonly owner: string;
  readonly leaseMs: number;
  readonly maxStepDurationMs: number;
  readonly maxSuspendAttempts: number;
  readonly maxSuspendAgeMs: number;
  readonly retentionMs: number;
  readonly participantRetentionMs: number;
  readonly recoveryBatchSize: number;

  private readonly backoff: Backoff;

  /**
   * @throws SagaError `InvalidConfiguration` if the lease does not exceed the time
   *   of a step: another node could take the saga in the middle of a call.
   */
  constructor(input: SagaSettingsInput, random: RandomSource) {
    this.owner = input.owner;
    this.leaseMs = input.leaseMs ?? SagaSettings.DEFAULT_LEASE_MS;
    this.maxStepDurationMs =
      input.maxStepDurationMs ?? SagaSettings.DEFAULT_MAX_STEP_MS;
    this.maxSuspendAttempts =
      input.maxSuspendAttempts ?? SagaSettings.DEFAULT_MAX_SUSPEND_ATTEMPTS;
    this.maxSuspendAgeMs =
      input.maxSuspendAgeMs ?? SagaSettings.DEFAULT_MAX_SUSPEND_AGE_MS;
    this.retentionMs = input.retentionMs ?? SagaSettings.DEFAULT_RETENTION_MS;
    this.participantRetentionMs =
      input.participantRetentionMs ??
      ProcessedCallRetentionJob.DEFAULT_RETENTION_MS;
    this.recoveryBatchSize =
      input.recoveryBatchSize ?? SagaSettings.DEFAULT_RECOVERY_BATCH_SIZE;
    this.backoff = new Backoff(SagaSettings.BACKOFF, random);
    if (this.leaseMs <= this.maxStepDurationMs) {
      throw new SagaError(
        SagaErrorCode.InvalidConfiguration,
        `leaseMs (${this.leaseMs}) must be greater than maxStepDurationMs (${this.maxStepDurationMs})`,
      );
    }
  }

  /**
   * Longest `maxLifetimeMs` a saga may declare: a compensation that starts at the end of the lifetime may still be
   * suspended `maxSuspendAgeMs`, and all of it must fit in the time participants keep the result of a call.
   * @returns The limit in milliseconds.
   */
  lifetimeLimitMs(): number {
    return this.participantRetentionMs - this.maxSuspendAgeMs;
  }

  /**
   * Caps and wait of a step's suspension.
   * @returns The suspend policy.
   */
  suspendPolicy(): SuspendPolicy {
    return {
      maxSuspendAttempts: this.maxSuspendAttempts,
      maxSuspendAgeMs: this.maxSuspendAgeMs,
      backoff: (attempt) =>
        this.backoff.delay(Math.min(attempt, Backoff.MAX_ATTEMPT)),
    };
  }
}

/** Engine configuration values. Those not passed take their default value from `SagaSettings`. */
export interface SagaSettingsInput {
  /** Identity of this process. The lease tokens are derived from it. */
  readonly owner: string;
  /** Lease duration in milliseconds. Must exceed `maxStepDurationMs`. */
  readonly leaseMs?: number;
  /** Longest expected call to a call, in milliseconds. */
  readonly maxStepDurationMs?: number;
  /** Failed attempts in suspension before requiring intervention. */
  readonly maxSuspendAttempts?: number;
  /** Time in suspension before requiring intervention, in milliseconds. */
  readonly maxSuspendAgeMs?: number;
  /** How long a finished saga is kept before `SagaRetentionJob` deletes it, in milliseconds. */
  readonly retentionMs?: number;
  /**
   * How long participants keep the result of a call (`ProcessedCallRetentionJob`), in milliseconds. A saga's lifetime
   * plus `maxSuspendAgeMs` must fit in it, so an uncertain step can still be repeated with its key.
   */
  readonly participantRetentionMs?: number;
  /** Sagas that `SagaRecoveryJob` resumes per pass. */
  readonly recoveryBatchSize?: number;
}
