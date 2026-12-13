import { PlatformErrorCode } from '@contracts/platform';
import {
  JobScheduleKind,
  PlatformError,
  ScheduledJob,
  type Clock,
  type JobSchedule,
} from '@platform/kernel';
import { type LoggerPort } from '@platform/observability';
import type { SagaManager } from './saga-manager.ts';
import { type SagaSettings } from './saga-settings.ts';
import { SagaInstance } from './saga-instance.ts';
import { type SagaStore } from './saga-store.ts';
import { SagaError, SagaErrorCode } from './saga-error.ts';
import { SagaJob } from '../domain/saga.enum.ts';

/** Collaborators of `SagaRecoveryJob`. */
export interface SagaRecoveryJobDeps {
  readonly sagas: Pick<SagaManager, 'resume' | 'recover' | 'types'>;
  readonly store: SagaStore;
  readonly settings: SagaSettings;
  readonly clock: Clock;
  /**
   * Set in the service that owns the saga log: how long an owner has to pick a saga up again before the job finishes
   * it from the log with `SagaManager.recover`, whatever its type.
   */
  readonly abandonedAfterMs?: number;
  readonly logger?: LoggerPort;
}

/**
 * Resumes this service's sagas that were left without a run or that are due for a retry. In the service that owns the
 * saga log it also sweeps every type and finishes from the log each saga abandoned for `abandonedAfterMs`.
 */
export class SagaRecoveryJob extends ScheduledJob {
  /** Contention errors: another run holds the saga, so it is not a failure. */
  private static readonly CONTENTION: ReadonlySet<string> = new Set([
    SagaErrorCode.ConcurrentModification,
    SagaErrorCode.LeaseNotAcquired,
    SagaErrorCode.LeaseLost,
  ]);

  /**
   * Well below the default lease (30 s): an orphaned saga is resumed
   * shortly after its lease expires, without polling the database all the time.
   */
  static readonly EVERY_MS = 5_000;
  /** Staggers the passes of several nodes so they do not query the database at the same time. */
  static readonly JITTER_RATIO = 0.1;

  readonly name = SagaJob.Recovery;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: SagaRecoveryJob.EVERY_MS,
    jitterRatio: SagaRecoveryJob.JITTER_RATIO,
  };

  constructor(private readonly deps: SagaRecoveryJobDeps) {
    super();
  }

  /** One pass: `runOnce(settings.recoveryBatchSize)`. */
  override async run(): Promise<void> {
    await this.runOnce(this.deps.settings.recoveryBatchSize);
  }

  /**
   * Resumes up to `limit` recoverable sagas. An error in one is logged and the
   * batch continues; those held by another run (contention) are skipped.
   * @param limit Maximum sagas.
   * @returns The report.
   */
  async runOnce(limit: number): Promise<RecoveryReport> {
    const { sagas, clock, abandonedAfterMs } = this.deps;
    const report: RecoveryReport = { resumed: [], failed: [] };
    const types = sagas.types();
    if (types.length > 0) {
      await this.pass(report, clock.now(), limit, types, (id) =>
        sagas.resume(id),
      );
    }
    if (abandonedAfterMs !== undefined) {
      const due = new Date(clock.now().getTime() - abandonedAfterMs);
      await this.pass(report, due, limit, null, (id) =>
        sagas.recover(id, abandonedAfterMs),
      );
    }
    return report;
  }

  private async pass(
    { resumed, failed }: RecoveryReport,
    due: Date,
    limit: number,
    types: readonly string[] | null,
    finish: (sagaId: string) => Promise<unknown>,
  ): Promise<void> {
    const candidates = await this.deps.store.findRecoverable(due, limit, types);
    for (const candidate of candidates) {
      try {
        await this.deps.store.runIn(candidate, () => finish(candidate.id));
        resumed.push(candidate.id);
      } catch (error) {
        const code = error instanceof SagaError ? error.code : undefined;
        if (code !== undefined && SagaRecoveryJob.CONTENTION.has(code)) {
          continue;
        }
        const errorCode =
          error instanceof PlatformError
            ? error.code
            : PlatformErrorCode.InternalUnexpected;
        this.deps.logger?.error('saga recovery failed', {
          sagaId: candidate.id,
          errorCode,
          error,
        });
        failed.push({
          sagaId: candidate.id,
          errorCode,
          detail: SagaInstance.errorDetail(error),
        });
      }
    }
  }
}

/** A saga that the job could not resume because of an error. */
export interface RecoveryFailure {
  readonly sagaId: string;
  /** Code of the `PlatformError`, or `PLATFORM.INTERNAL.UNEXPECTED` for any other error. */
  readonly errorCode: string;
  /** Code, or name and message, of the error, without input values. */
  readonly detail: string;
}

/** Result of one pass of the recovery job. */
export interface RecoveryReport {
  readonly resumed: string[];
  readonly failed: RecoveryFailure[];
}
