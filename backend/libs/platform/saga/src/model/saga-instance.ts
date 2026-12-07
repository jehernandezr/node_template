import type { CompiledSaga } from '../definition/compiled-saga.ts';
import { SagaError } from '../errors/saga-error.ts';
import { SagaErrorCode } from '../errors/saga-error-code.enum.ts';
import type { SagaCallContext } from './saga-call-context.ts';
import type { SagaInstanceProps } from './saga-instance-props.ts';
import { SagaStatus } from './saga-status.enum.ts';
import { StepDirection } from './step-direction.enum.ts';
import { StepStatus } from './step-status.enum.ts';
import type { StartSagaInstance } from './start-saga-instance.ts';
import type { StepLog } from './step-log.ts';
import type { SuspendPolicy } from './suspend-policy.ts';

/** States that end the saga: no run resumes it. */
const FINISHED: ReadonlySet<SagaStatus> = new Set([
  SagaStatus.Completed,
  SagaStatus.Compensated,
  SagaStatus.CompensationFailed,
  SagaStatus.RequiresIntervention,
]);

/**
 * Saga aggregate. Immutable: each transition is a pure method that
 * returns a new instance, with no I/O. The engine decides when to apply them and
 * the `SagaStore` persists them.
 */
export class SagaInstance {
  private constructor(private readonly data: SagaInstanceProps) {}

  /**
   * Rebuilds the instance from what the store saved.
   * @param props Stored fields.
   * @returns The instance.
   */
  static rehydrate(props: SagaInstanceProps): SagaInstance {
    return new SagaInstance(props);
  }

  /**
   * New instance in `Running`, at step 0 forward, version 0 and with the lease of the starting run.
   * @param input Id, type, state and lease.
   * @returns The instance.
   */
  static start(input: StartSagaInstance): SagaInstance {
    return new SagaInstance({
      id: input.id,
      type: input.type,
      idempotencyKey: input.idempotencyKey,
      status: SagaStatus.Running,
      state: input.state,
      currentStep: 0,
      direction: StepDirection.Forward,
      version: 0,
      leaseToken: input.leaseToken,
      leaseUntil: input.leaseUntil,
      nextAttemptAt: null,
      attempts: 0,
      suspendedSince: null,
      deadlineAt: input.deadlineAt,
      lastErrorCode: null,
      lastErrorDetail: null,
      context: SagaInstance.normalizeContext(input.context),
      inputDigest: input.inputDigest,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  /** Only the present fields: so the store does not save `undefined` keys and a saga without context ends up as `null`. */
  private static normalizeContext(
    context: SagaCallContext | undefined,
  ): SagaCallContext | null {
    const kept: { tenantId?: string; actorId?: string; traceparent?: string } =
      {};
    if (context?.tenantId !== undefined) {
      kept.tenantId = context.tenantId;
    }
    if (context?.actorId !== undefined) {
      kept.actorId = context.actorId;
    }
    if (context?.traceparent !== undefined) {
      kept.traceparent = context.traceparent;
    }
    return Object.keys(kept).length === 0 ? null : kept;
  }

  /**
   * The persistent fields, for the store.
   * @returns The fields.
   */
  toProps(): SagaInstanceProps {
    return this.data;
  }

  /** UUIDv7 that identifies the run, the key of its row in the saga store. */
  get id(): string {
    return this.data.id;
  }
  /** Name of the definition the run follows, by which the registry finds its steps. */
  get type(): string {
    return this.data.type;
  }
  /** Idempotency key of the start, if any. */
  get idempotencyKey(): string | null {
    return this.data.idempotencyKey;
  }
  /** Where the run is: running, suspended, compensating, finished either way, or waiting for a person. */
  get status(): SagaStatus {
    return this.data.status;
  }
  /** Data the steps accumulate as the run advances, stored as JSON. */
  get state(): unknown {
    return this.data.state;
  }
  /** Index of the current step. */
  get currentStep(): number {
    return this.data.currentStep;
  }
  /** Direction of the run: forward or compensating. */
  get direction(): StepDirection {
    return this.data.direction;
  }
  /** Version for the guarded writes. */
  get version(): number {
    return this.data.version;
  }
  /** Token of the run that holds the lease. */
  get leaseToken(): string | null {
    return this.data.leaseToken;
  }
  /** End of the lease. */
  get leaseUntil(): Date | null {
    return this.data.leaseUntil;
  }
  /** When the next attempt is due. */
  get nextAttemptAt(): Date | null {
    return this.data.nextAttemptAt;
  }
  /** Attempts of the current step. */
  get attempts(): number {
    return this.data.attempts;
  }
  /** Instant the current suspension started. */
  get suspendedSince(): Date | null {
    return this.data.suspendedSince;
  }
  /** Deadline of the whole saga. */
  get deadlineAt(): Date | null {
    return this.data.deadlineAt;
  }
  /** Code of the error that made the current step fail or suspend. */
  get lastErrorCode(): string | null {
    return this.data.lastErrorCode;
  }
  /** Redacted detail of the error that made the current step fail or suspend. */
  get lastErrorDetail(): string | null {
    return this.data.lastErrorDetail;
  }
  /** Context of the calls: tenant, actor and trace. */
  get context(): SagaCallContext | null {
    return this.data.context;
  }
  /** Fingerprint of the initial state. */
  get inputDigest(): string {
    return this.data.inputDigest;
  }
  /** Instant the saga was created. */
  get createdAt(): Date {
    return this.data.createdAt;
  }
  /** Instant of the last change. */
  get updatedAt(): Date {
    return this.data.updatedAt;
  }

  /** Tenant that owns the saga (the one in its context), or `null`. */
  get tenantId(): string | null {
    return this.data.context?.tenantId ?? null;
  }

  /**
   * Tells whether the saga reached a terminal status.
   * @returns `true` when finished.
   */
  isFinished(): boolean {
    return FINISHED.has(this.data.status);
  }

  /**
   * Whether the saga deadline already passed at `now`.
   * @param now Current instant.
   * @returns `true` when passed.
   */
  deadlinePassed(now: Date): boolean {
    return (
      this.data.deadlineAt !== null &&
      now.getTime() >= this.data.deadlineAt.getTime()
    );
  }

  /**
   * This instance, found by its idempotency key, as the result of a
   * repeated start: only if it is of the same type and has the same initial state.
   * @param type Requested type.
   * @param inputDigest Fingerprint of the requested state.
   * @returns The instance.
   * @throws SagaError `IdempotencyKeyConflict` if the key is already used by another saga or another input.
   */
  reusableFor(type: string, inputDigest: string): SagaInstance {
    if (this.data.type !== type) {
      throw new SagaError(
        SagaErrorCode.IdempotencyKeyConflict,
        `Idempotency key is already used by a "${this.data.type}" saga, not "${type}"`,
      );
    }
    if (this.data.inputDigest !== inputDigest) {
      throw new SagaError(
        SagaErrorCode.IdempotencyKeyConflict,
        `Idempotency key is already used by saga ${this.data.id} with a different input`,
        { details: { sagaId: this.data.id } },
      );
    }
    return this;
  }

  /**
   * The same instance with another version; the store uses it when saving.
   * @param version New version.
   * @returns The instance.
   */
  withVersion(version: number): SagaInstance {
    return new SagaInstance({ ...this.data, version });
  }

  /**
   * The same instance with another lease; the store uses it when taking, renewing or releasing it.
   * @param leaseToken New token.
   * @param leaseUntil New lease end.
   * @returns The instance.
   */
  withLease(leaseToken: string | null, leaseUntil: Date | null): SagaInstance {
    return new SagaInstance({ ...this.data, leaseToken, leaseUntil });
  }

  /**
   * Marks the dispatch of an attempt: `Running` going forward, `Compensating` when undoing.
   * @param direction Direction of the attempt.
   * @param now Current instant.
   * @returns The instance.
   */
  recordDispatch(direction: StepDirection, now: Date): SagaInstance {
    return this.next(
      {
        status:
          direction === StepDirection.Forward
            ? SagaStatus.Running
            : SagaStatus.Compensating,
        nextAttemptAt: null,
      },
      now,
    );
  }

  /**
   * Step `index` completed: applies `state`, advances or ends in `Completed` and clears the error from previous attempts.
   * @param compiled Compiled saga.
   * @param index Completed step.
   * @param state New state.
   * @param now Current instant.
   * @returns The instance.
   */
  completeStep(
    compiled: CompiledSaga<unknown>,
    index: number,
    state: unknown,
    now: Date,
  ): SagaInstance {
    const next = index + 1;
    const done = next >= compiled.steps.length;
    return this.next(
      {
        state,
        status: done ? SagaStatus.Completed : SagaStatus.Running,
        currentStep: done ? index : next,
        attempts: 0,
        suspendedSince: null,
        nextAttemptAt: null,
        lastErrorCode: null,
        lastErrorDetail: null,
      },
      now,
    );
  }

  /**
   * Starts compensating from `from` (inclusive) downward. Ends in
   * `Compensated` at once if nothing needs to be undone.
   * @param compiled Compiled saga.
   * @param steps Step log.
   * @param from Step to start from.
   * @param code Error code.
   * @param detail Error detail.
   * @param now Current instant.
   * @returns The instance.
   */
  startCompensation(
    compiled: CompiledSaga<unknown>,
    steps: StepLog,
    from: number,
    code: string,
    detail: string | null,
    now: Date,
  ): SagaInstance {
    const next = this.compensableFrom(compiled, steps, from);
    return this.next(
      {
        direction: StepDirection.Compensate,
        status:
          next === null ? SagaStatus.Compensated : SagaStatus.Compensating,
        currentStep: next ?? this.data.currentStep,
        attempts: 0,
        suspendedSince: null,
        nextAttemptAt: null,
        lastErrorCode: code,
        lastErrorDetail: detail,
      },
      now,
    );
  }

  /**
   * Moves to the next step to undo below `from`, keeping the error that started the compensation.
   * @param compiled Compiled saga.
   * @param steps Step log.
   * @param from Step compensated.
   * @param now Current instant.
   * @returns The instance.
   */
  completeCompensation(
    compiled: CompiledSaga<unknown>,
    steps: StepLog,
    from: number,
    now: Date,
  ): SagaInstance {
    const next = this.compensableFrom(compiled, steps, from);
    return this.next(
      {
        status:
          next === null ? SagaStatus.Compensated : SagaStatus.Compensating,
        currentStep: next ?? this.data.currentStep,
        attempts: 0,
        suspendedSince: null,
        nextAttemptAt: null,
      },
      now,
    );
  }

  /**
   * Pauses to retry, or requires intervention when the suspension limits are exceeded.
   * The start of the suspension is kept even when giving up, so the instance shows how long the step had been failing.
   * @param code Error code.
   * @param detail Error detail.
   * @param now Current instant.
   * @param policy Suspend policy.
   * @param notAfter Latest instant for the next attempt, such as the saga deadline; `null` for no limit.
   * @returns The instance.
   */
  suspend(
    code: string,
    detail: string | null,
    now: Date,
    policy: SuspendPolicy,
    notAfter: Date | null = null,
  ): SagaInstance {
    const attempts = this.data.attempts + 1;
    const since = this.data.suspendedSince ?? now;
    const exhausted = this.suspensionExhausted(now, policy);
    const retryAt = now.getTime() + policy.backoff(attempts);
    return this.next(
      {
        status: exhausted
          ? SagaStatus.RequiresIntervention
          : SagaStatus.Suspended,
        attempts,
        suspendedSince: since,
        nextAttemptAt: exhausted
          ? null
          : SagaInstance.capped(retryAt, notAfter),
        lastErrorCode: code,
        lastErrorDetail: detail,
      },
      now,
    );
  }

  /**
   * Whether one more suspension would pass the limits of `policy`: its number of attempts or the age of the
   * suspension that is running.
   * @param now Current instant.
   * @param policy Suspend policy.
   * @returns `true` when the next suspension gives up.
   */
  suspensionExhausted(now: Date, policy: SuspendPolicy): boolean {
    const since = this.data.suspendedSince ?? now;
    return (
      this.data.attempts + 1 > policy.maxSuspendAttempts ||
      now.getTime() - since.getTime() >= policy.maxSuspendAgeMs
    );
  }

  /**
   * Short pause after a call in which the participant made progress: tries again with the first wait of
   * `policy` and without spending suspensions, which are counted again from zero.
   * @param code Progress reason.
   * @param detail Detail.
   * @param now Current instant.
   * @param policy Suspend policy.
   * @param notAfter Latest instant for the next attempt, such as the saga deadline; `null` for no limit.
   * @returns The instance.
   */
  continueAfterProgress(
    code: string,
    detail: string | null,
    now: Date,
    policy: SuspendPolicy,
    notAfter: Date | null = null,
  ): SagaInstance {
    return this.next(
      {
        status: SagaStatus.Suspended,
        attempts: 0,
        suspendedSince: null,
        nextAttemptAt: SagaInstance.capped(
          now.getTime() + policy.backoff(1),
          notAfter,
        ),
        lastErrorCode: code,
        lastErrorDetail: detail,
      },
      now,
    );
  }

  /**
   * Stops the saga until a person decides: `RequiresIntervention` or `CompensationFailed`.
   * @param status Terminal status.
   * @param code Error code.
   * @param detail Error detail.
   * @param now Current instant.
   * @returns The instance.
   */
  finish(
    status: SagaStatus.RequiresIntervention | SagaStatus.CompensationFailed,
    code: string,
    detail: string | null,
    now: Date,
  ): SagaInstance {
    return this.next(
      {
        status,
        nextAttemptAt: null,
        suspendedSince: null,
        lastErrorCode: code,
        lastErrorDetail: detail,
      },
      now,
    );
  }

  /** Copy with `patch` applied and the last write date set to `now`. */
  private next(patch: Partial<SagaInstanceProps>, now: Date): SagaInstance {
    return new SagaInstance({ ...this.data, ...patch, updatedAt: now });
  }

  /**
   * First step to undo at `from` or below, or `null` if nothing needs
   * to be undone. Read-only steps have no compensation and are skipped.
   */
  private compensableFrom(
    compiled: CompiledSaga<unknown>,
    steps: StepLog,
    from: number,
  ): number | null {
    for (let index = from; index >= 0; index--) {
      if (compiled.steps[index]?.compensationCallId === null) {
        continue;
      }
      const entry = steps.find(index, StepDirection.Forward);
      if (
        entry?.status === StepStatus.Succeeded ||
        entry?.status === StepStatus.Dispatched ||
        entry?.status === StepStatus.Uncertain
      ) {
        return index;
      }
    }
    return null;
  }

  private static capped(atMs: number, notAfter: Date | null): Date {
    return new Date(
      notAfter === null ? atMs : Math.min(atMs, notAfter.getTime()),
    );
  }
}
