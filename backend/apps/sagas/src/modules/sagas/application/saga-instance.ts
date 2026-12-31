import { SagaError, SagaErrorCode } from './saga-error.ts';
import { SagaIntervention } from '@contracts/sagas';
import {
  SagaStatus,
  StepDirection,
  StepStatus,
  type SagaEventKind,
} from '../domain/saga.enum.ts';
import {
  CanonicalJson,
  NonJsonValueError,
  type RpcOutcome,
  RpcOutcomeKind,
} from '@platform/primitives';
import { CompensationKey, StepKeyDirection } from '@platform/internal-api';
import { PlatformError } from '@platform/kernel';

/**
 * Saga aggregate. Immutable: each transition is a pure method that
 * returns a new instance, with no I/O. The engine decides when to apply them and
 * the `SagaStore` persists them.
 */
export class SagaInstance {
  /** Anything longer than this is truncated in `lastErrorDetail`, so a huge message does not bloat the instance. */
  static readonly MAX_ERROR_DETAIL_LENGTH = 300;

  /** States that end the saga: no run resumes it. */
  private static readonly FINISHED: ReadonlySet<SagaStatus> = new Set([
    SagaStatus.Completed,
    SagaStatus.Compensated,
    SagaStatus.CompensationFailed,
    SagaStatus.RequiresIntervention,
    SagaStatus.Resolved,
  ]);

  private static readonly KEY_DIRECTIONS: Readonly<
    Record<StepDirection, StepKeyDirection>
  > = {
    [StepDirection.Forward]: StepKeyDirection.Forward,
    [StepDirection.Compensate]: StepKeyDirection.Compensate,
  };

  /** The fields of `SagaInstanceProps`, documented there. */
  declare readonly id: string;
  declare readonly type: string;
  declare readonly idempotencyKey: string | null;
  declare readonly status: SagaStatus;
  declare readonly state: unknown;
  declare readonly currentStep: number;
  declare readonly stepCount: number;
  declare readonly direction: StepDirection;
  declare readonly version: number;
  declare readonly leaseToken: string | null;
  declare readonly leaseUntil: Date | null;
  declare readonly nextAttemptAt: Date | null;
  declare readonly attempts: number;
  declare readonly suspendedSince: Date | null;
  declare readonly deadlineAt: Date | null;
  declare readonly lastErrorCode: string | null;
  declare readonly lastErrorDetail: string | null;
  declare readonly context: SagaRpcContext | null;
  declare readonly inputDigest: string;
  declare readonly createdAt: Date;
  declare readonly updatedAt: Date;

  /**
   * @param data Persistent fields.
   * @param steps Its step journal: one entry per step and direction, forward before compensation.
   */
  private constructor(
    private readonly data: SagaInstanceProps,
    readonly steps: readonly StepLogEntry[] = [],
  ) {
    Object.assign(this, data);
  }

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
      stepCount: input.stepCount,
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
    context: SagaRpcContext | null,
  ): SagaRpcContext | null {
    const kept = Object.fromEntries(
      Object.entries(context ?? {}).filter(([, value]) => value !== undefined),
    ) as SagaRpcContext;
    return Object.keys(kept).length === 0 ? null : kept;
  }

  /**
   * The persistent fields, for the store.
   * @returns The fields.
   */
  toProps(): SagaInstanceProps {
    return this.data;
  }

  /** Tenant that owns the saga (the one in its context), or `null`. */
  get tenantId(): string | null {
    return this.context?.tenantId ?? null;
  }

  /**
   * The same instance with the journal the store read.
   * @param entries Stored entries.
   * @returns The instance.
   */
  withSteps(entries: readonly StepLogEntry[]): SagaInstance {
    return new SagaInstance(this.data, entries);
  }

  /**
   * The journal entry of a step in one direction, if it exists.
   * @param stepIndex Step index.
   * @param direction Direction.
   * @returns The entry, or `null`.
   */
  entry(stepIndex: number, direction: StepDirection): StepLogEntry | null {
    return (
      this.steps.find(
        (item) => item.stepIndex === stepIndex && item.direction === direction,
      ) ?? null
    );
  }

  /**
   * The same instance with `entry` in place of its predecessor in the journal, or appended if it is new.
   * @param entry Entry to add.
   * @returns The instance.
   */
  withEntry(entry: StepLogEntry): SagaInstance {
    const matches = (item: StepLogEntry): boolean =>
      item.stepIndex === entry.stepIndex && item.direction === entry.direction;
    return new SagaInstance(
      this.data,
      this.steps.some(matches)
        ? this.steps.map((item) => (matches(item) ? entry : item))
        : [...this.steps, entry],
    );
  }

  /**
   * Idempotency key of a step attempt, `${sagaId}:${stepIndex}:${direction}`, reused on every attempt. It follows
   * `CompensationKey`, so the participant writes the tombstone of the forward step when it receives its compensation.
   * @param sagaId Saga id.
   * @param stepIndex Step index.
   * @param direction Direction.
   * @returns The key.
   */
  static stepKey(
    sagaId: string,
    stepIndex: number,
    direction: StepDirection,
  ): string {
    return CompensationKey.of(
      `${sagaId}:${stepIndex}`,
      SagaInstance.KEY_DIRECTIONS[direction],
    );
  }

  /**
   * Rejects what does not survive JSON with its shape intact, with the rules of `CanonicalJson`: functions, symbols,
   * bigints, non-finite numbers, cycles, `undefined` inside arrays and objects that are not plain. A top-level
   * `undefined` is accepted.
   * @param value Value to check.
   * @throws SagaError `InvalidState`
   */
  static assertJson(value: unknown): void {
    if (value === undefined) {
      return;
    }
    try {
      CanonicalJson.canonicalize(value);
    } catch (error) {
      if (error instanceof NonJsonValueError) {
        throw new SagaError(
          SagaErrorCode.InvalidState,
          `Saga state is not JSON: ${error.message}`,
          { details: error.details },
        );
      }
      throw error;
    }
  }

  /**
   * Deep copy through JSON, the only representation that survives the store.
   * @param value Value to copy.
   * @returns The copy.
   */
  static clone<T>(value: T): T {
    if (value === undefined) {
      return value;
    }
    const text = JSON.stringify(value);
    return text === undefined ? (undefined as T) : (JSON.parse(text) as T);
  }

  /**
   * Stable fingerprint of a value, to compare initial states.
   * @param value Value to fingerprint.
   * @returns The fingerprint.
   */
  static digest(value: unknown): string {
    return CanonicalJson.digest(value ?? null);
  }

  /**
   * What failed, for whoever handles an intervention: a platform error gives its code and message, which by
   * convention carry no input values; any other error its name and message. Truncated to `MAX_ERROR_DETAIL_LENGTH`.
   * @param error Error to describe.
   * @returns The detail.
   */
  static errorDetail(error: unknown): string {
    let text: string;
    if (PlatformError.is(error)) {
      text = `${error.code}: ${error.message}`;
    } else if (error instanceof Error) {
      text = `${error.name}: ${error.message}`;
    } else {
      text = `thrown ${typeof error}`;
    }
    const max = SagaInstance.MAX_ERROR_DETAIL_LENGTH;
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  }

  /**
   * Tells whether the saga reached a terminal status.
   * @returns `true` when finished.
   */
  isFinished(): boolean {
    return SagaInstance.FINISHED.has(this.status);
  }

  /**
   * Whether the service that owns the saga left it unfinished: running or compensating with a lease expired, or
   * suspended with its retry overdue, for at least `graceMs` at `now`.
   * @param now Current instant.
   * @param graceMs How long the owner had to pick it up again.
   * @returns `true` when abandoned.
   */
  abandoned(now: Date, graceMs: number): boolean {
    const due = now.getTime() - graceMs;
    const { status, leaseUntil, nextAttemptAt } = this;
    if (status === SagaStatus.Running || status === SagaStatus.Compensating) {
      return leaseUntil === null || leaseUntil.getTime() <= due;
    }
    return (
      status === SagaStatus.Suspended &&
      nextAttemptAt !== null &&
      nextAttemptAt.getTime() <= due
    );
  }

  /**
   * Whether the saga deadline already passed at `now`.
   * @param now Current instant.
   * @returns `true` when passed.
   */
  deadlinePassed(now: Date): boolean {
    return (
      this.deadlineAt !== null && now.getTime() >= this.deadlineAt.getTime()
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
    if (this.type !== type) {
      throw new SagaError(
        SagaErrorCode.IdempotencyKeyConflict,
        `Idempotency key is already used by a "${this.type}" saga, not "${type}"`,
      );
    }
    if (this.inputDigest !== inputDigest) {
      throw new SagaError(
        SagaErrorCode.IdempotencyKeyConflict,
        `Idempotency key is already used by saga ${this.id} with a different input`,
        { details: { sagaId: this.id } },
      );
    }
    return this;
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
   * @param index Completed step.
   * @param state New state.
   * @param now Current instant.
   * @returns The instance.
   */
  completeStep(index: number, state: unknown, now: Date): SagaInstance {
    const next = index + 1;
    const done = next >= this.stepCount;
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
   * @param from Step to start from.
   * @param code Error code.
   * @param detail Error detail.
   * @param now Current instant.
   * @returns The instance.
   */
  startCompensation(
    from: number,
    code: string,
    detail: string | null,
    now: Date,
  ): SagaInstance {
    const next = this.compensableFrom(from);
    return this.next(
      {
        direction: StepDirection.Compensate,
        status:
          next === null ? SagaStatus.Compensated : SagaStatus.Compensating,
        currentStep: next ?? this.currentStep,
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
   * @param from Step compensated.
   * @param now Current instant.
   * @returns The instance.
   */
  completeCompensation(from: number, now: Date): SagaInstance {
    const next = this.compensableFrom(from);
    return this.next(
      {
        status:
          next === null ? SagaStatus.Compensated : SagaStatus.Compensating,
        currentStep: next ?? this.currentStep,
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
    const attempts = this.attempts + 1;
    const since = this.suspendedSince ?? now;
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

  /** Whether one more suspension would pass the limits of `policy`: its attempts or the age of the running suspension. */
  private suspensionExhausted(now: Date, policy: SuspendPolicy): boolean {
    const since = this.suspendedSince ?? now;
    return (
      this.attempts + 1 > policy.maxSuspendAttempts ||
      now.getTime() - since.getTime() >= policy.maxSuspendAgeMs
    );
  }

  /** Short pause after a call in which the participant made progress: retries after the first wait and counts suspensions again from zero. */
  private continueAfterProgress(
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

  /**
   * Applies what an operator decided for a saga that stopped for a person. `Retry` puts it back to run the stopped
   * step, forward or compensating, so its owner picks it up; `Compensate` undoes the finished steps of a saga that
   * stopped going forward, with `CompensationRequested`; `Resolve` settles it, with the reason as its detail.
   * @param intervention What the operator decided.
   * @param reason Why, kept as the detail when resolving.
   * @param now Current instant.
   * @returns The instance.
   * @throws SagaError `InvalidState` if the saga is not waiting for a person, or compensating one that already was.
   */
  intervene(
    intervention: SagaIntervention,
    reason: string,
    now: Date,
  ): SagaInstance {
    const { status, direction, currentStep } = this;
    const stopped =
      status === SagaStatus.RequiresIntervention ||
      status === SagaStatus.CompensationFailed;
    const forward = direction === StepDirection.Forward;
    if (
      !stopped ||
      (intervention === SagaIntervention.Compensate && !forward)
    ) {
      throw new SagaError(
        SagaErrorCode.InvalidState,
        `Saga ${this.id} in ${status} going ${direction} cannot ${intervention}`,
      );
    }
    switch (intervention) {
      case SagaIntervention.Retry:
        return this.next(
          {
            status: forward ? SagaStatus.Running : SagaStatus.Compensating,
            attempts: 0,
            nextAttemptAt: null,
            suspendedSince: null,
          },
          now,
        );
      case SagaIntervention.Compensate:
        return this.startCompensation(
          currentStep,
          SagaErrorCode.CompensationRequested,
          reason.slice(0, SagaInstance.MAX_ERROR_DETAIL_LENGTH),
          now,
        );
      case SagaIntervention.Resolve:
        return this.next(
          {
            status: SagaStatus.Resolved,
            lastErrorDetail: reason.slice(
              0,
              SagaInstance.MAX_ERROR_DETAIL_LENGTH,
            ),
          },
          now,
        );
    }
  }

  /**
   * Starts undoing a saga that stops going forward: from the current step when it was dispatched and may have applied,
   * otherwise from the step before it.
   * @param code Why it is undone.
   * @param now Current instant.
   * @returns The instance.
   */
  undo(code: string, now: Date): SagaInstance {
    const status = this.entry(this.currentStep, StepDirection.Forward)?.status;
    const unfinished =
      status === StepStatus.Dispatched || status === StepStatus.Uncertain;
    return this.startCompensation(
      unfinished ? this.currentStep : this.currentStep - 1,
      code,
      null,
      now,
    );
  }

  /**
   * Where a forward attempt that did not succeed leaves the saga:
   * - `business-error`: undoes it from the step before, or asks for a person in a step that cannot be undone.
   * - `protocol-violation`: undoes it including the step, or asks for a person in a step that cannot be undone.
   * - `transient-failure` and `uncertain`: suspends to retry, never later than the deadline of a step that can be
   *   undone. A step that can be undone gives up once the deadline passes or the suspension runs out, and is undone
   *   including the step. A progress reason of the step retries without spending suspensions.
   * @param dispatched The dispatched entry of the attempt.
   * @param outcome What the call returned.
   * @param now Current instant.
   * @param rules How the step reacts.
   * @returns The instance and the finished entry.
   */
  afterFailedStep(
    dispatched: StepLogEntry,
    outcome: FailedRpcOutcome,
    now: Date,
    rules: StepRules,
  ): StepTransition {
    const index = dispatched.stepIndex;
    const { undoable, policy } = rules;
    if (outcome.kind === RpcOutcomeKind.BusinessError) {
      const entry = SagaInstance.closed(
        dispatched,
        StepStatus.Failed,
        outcome.code,
        now,
      );
      return {
        entry,
        instance: undoable
          ? this.withEntry(entry).startCompensation(
              index - 1,
              outcome.code,
              null,
              now,
            )
          : this.finish(
              SagaStatus.RequiresIntervention,
              outcome.code,
              null,
              now,
            ),
      };
    }
    if (outcome.kind === RpcOutcomeKind.ProtocolViolation) {
      const code = SagaErrorCode.ProtocolViolation;
      const entry = SagaInstance.closed(
        dispatched,
        StepStatus.Uncertain,
        code,
        now,
      );
      return {
        entry,
        instance: undoable
          ? this.withEntry(entry).startCompensation(
              index,
              code,
              outcome.reason,
              now,
            )
          : this.finish(
              SagaStatus.RequiresIntervention,
              code,
              outcome.reason,
              now,
            ),
      };
    }
    const code = SagaInstance.retryCode(outcome);
    const detail = outcome.reason;
    const entry = SagaInstance.closed(
      dispatched,
      StepStatus.Uncertain,
      code,
      now,
    );
    const progressed =
      outcome.kind === RpcOutcomeKind.TransientFailure &&
      rules.progressReasons.has(detail);
    const gaveUp = this.deadlinePassed(now)
      ? SagaErrorCode.DeadlineExceeded
      : !progressed && this.suspensionExhausted(now, policy)
        ? SagaErrorCode.RetriesExhausted
        : null;
    if (undoable && gaveUp !== null) {
      return {
        entry,
        instance: this.withEntry(entry).startCompensation(
          index,
          gaveUp,
          detail,
          now,
        ),
      };
    }
    const notAfter = undoable ? this.deadlineAt : null;
    return {
      entry,
      instance: progressed
        ? this.continueAfterProgress(code, detail, now, policy, notAfter)
        : this.suspend(code, detail, now, policy, notAfter),
    };
  }

  /**
   * Where a compensation attempt leaves the saga: `success` moves to the next step to undo, `business-error` and
   * `protocol-violation` end in `CompensationFailed`, and the rest suspend to retry.
   * @param dispatched The dispatched entry of the attempt.
   * @param outcome What the call returned.
   * @param now Current instant.
   * @param policy Suspend policy.
   * @returns The instance and the finished entry.
   */
  afterCompensation(
    dispatched: StepLogEntry,
    outcome: RpcOutcome<unknown>,
    now: Date,
    policy: SuspendPolicy,
  ): StepTransition {
    switch (outcome.kind) {
      case RpcOutcomeKind.Success: {
        const entry = SagaInstance.closed(
          dispatched,
          StepStatus.Succeeded,
          null,
          now,
        );
        return {
          entry,
          instance: this.withEntry(entry).completeCompensation(
            dispatched.stepIndex - 1,
            now,
          ),
        };
      }
      case RpcOutcomeKind.BusinessError:
        return {
          entry: SagaInstance.closed(
            dispatched,
            StepStatus.Failed,
            outcome.code,
            now,
          ),
          instance: this.finish(
            SagaStatus.CompensationFailed,
            outcome.code,
            null,
            now,
          ),
        };
      case RpcOutcomeKind.ProtocolViolation: {
        const code = SagaErrorCode.ProtocolViolation;
        return {
          entry: SagaInstance.closed(
            dispatched,
            StepStatus.Uncertain,
            code,
            now,
          ),
          instance: this.finish(
            SagaStatus.CompensationFailed,
            code,
            outcome.reason,
            now,
          ),
        };
      }
      default: {
        const code = SagaInstance.retryCode(outcome);
        return {
          entry: SagaInstance.closed(
            dispatched,
            StepStatus.Uncertain,
            code,
            now,
          ),
          instance: this.suspend(code, outcome.reason, now, policy),
        };
      }
    }
  }

  /**
   * A dispatched entry with its result.
   * @param dispatched The dispatched entry.
   * @param status Its result.
   * @param errorCode Its error code, if any.
   * @param now When it finished.
   * @param output What the call returned, on success.
   * @returns The finished entry.
   */
  static closed(
    dispatched: StepLogEntry,
    status: StepStatus,
    errorCode: string | null,
    now: Date,
    output?: unknown,
  ): StepLogEntry {
    return { ...dispatched, status, output, errorCode, finishedAt: now };
  }

  private static retryCode(
    outcome: RpcOutcome<unknown> & { readonly reason: string },
  ): SagaErrorCode {
    return outcome.kind === RpcOutcomeKind.Uncertain
      ? SagaErrorCode.UncertainOutcome
      : SagaErrorCode.TransientFailure;
  }

  /** Copy with `patch` applied and the last write date set to `now`. */
  private next(patch: Partial<SagaInstanceProps>, now: Date): SagaInstance {
    return new SagaInstance(
      { ...this.data, ...patch, updatedAt: now },
      this.steps,
    );
  }

  /**
   * First step to undo at `from` or below, or `null` if nothing needs to be undone. It reads the compensation each
   * forward entry recorded, so it needs no saga definition; read-only and forward-only steps have none and are skipped.
   */
  private compensableFrom(from: number): number | null {
    for (let index = from; index >= 0; index--) {
      const entry = this.entry(index, StepDirection.Forward);
      if (entry === null || entry.compensationCallId === null) {
        continue;
      }
      if (
        entry.status === StepStatus.Succeeded ||
        entry.status === StepStatus.Dispatched ||
        entry.status === StepStatus.Uncertain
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

/** Persistent fields of a saga instance: what the `SagaStore` saves and returns. */
export interface SagaInstanceProps {
  readonly id: string;
  readonly type: string;
  readonly idempotencyKey: string | null;
  readonly status: SagaStatus;
  readonly state: unknown;
  /** Index of the step being executed (forward) or compensated. */
  readonly currentStep: number;
  /** Number of steps of the definition, recorded at the start so the saga can finish from the log alone. */
  readonly stepCount: number;
  readonly direction: StepDirection;
  /** Optimistic concurrency version; the store bumps it on every guarded write. */
  readonly version: number;
  /** Token of the run that holds the lease, or `null`. */
  readonly leaseToken: string | null;
  readonly leaseUntil: Date | null;
  readonly nextAttemptAt: Date | null;
  /** Consecutive failed attempts of the current step. */
  readonly attempts: number;
  /** When the current suspension period started. */
  readonly suspendedSince: Date | null;
  readonly deadlineAt: Date | null;
  readonly lastErrorCode: string | null;
  /**
   * What failed besides the code, for whoever handles an intervention: the
   * reason of the RPC result, or the name and message of the error that
   * a step builder threw. Never the input or the state. It is cleared
   * when a step succeeds.
   */
  readonly lastErrorDetail: string | null;
  /** Context of the RPCs (tenant, actor, traceparent), or `null` if none was given. */
  readonly context: SagaRpcContext | null;
  /**
   * Fingerprint (`SagaInstance.digest`) of the initial state. An idempotent start
   * with the same key and different input is rejected.
   */
  readonly inputDigest: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Data with which `SagaInstance.start` creates a new instance. */
export interface StartSagaInstance {
  readonly id: string;
  readonly type: string;
  readonly idempotencyKey: string | null;
  /** Initial state already copied with `SagaInstance.clone`. */
  readonly state: unknown;
  readonly stepCount: number;
  readonly inputDigest: string;
  /** Saved without the absent fields, or `null` if it ends up empty. */
  readonly context: SagaRpcContext | null;
  /** Token of the run that starts the saga: it is born with the lease taken. */
  readonly leaseToken: string;
  readonly leaseUntil: Date;
  readonly deadlineAt: Date | null;
  readonly now: Date;
}

/** Journal entry: one attempt of a step in one direction. */
export interface StepLogEntry {
  readonly sagaId: string;
  readonly stepIndex: number;
  readonly callId: string;
  readonly direction: StepDirection;
  readonly status: StepStatus;
  /** `SagaInstance.stepKey(sagaId, stepIndex, direction)`, the same on every attempt. */
  readonly idempotencyKey: string;
  readonly input: unknown;
  readonly output: unknown;
  readonly errorCode: string | null;
  /**
   * W3C `traceparent` of the step, written with its dispatch. A retry of the
   * step, also from another node after a crash, runs in that trace. It is
   * `null` when there was no trace.
   */
  readonly traceparent: string | null;
  readonly startedAt: Date;
  readonly finishedAt: Date | null;
  /** Whether the step is retried until done and never undone. Always `false` on a compensation entry. */
  readonly forwardOnly: boolean;
  /**
   * RPC that undoes a forward entry, recorded with its dispatch; `null` for a forward-only or read-only step and on a
   * compensation entry. With `compensationInput` it lets anyone undo the step from the log alone.
   */
  readonly compensationCallId: string | null;
  /**
   * Input of `compensationCallId`, built from the state when the step is dispatched and again with the state after it
   * succeeds. Meaningful only when `compensationReady`.
   */
  readonly compensationInput: unknown;
  /** Whether `compensationInput` was built; a step whose input needs what it returns has none until it succeeds. */
  readonly compensationReady: boolean;
}

/** An outcome of a call that did not succeed. */
export type FailedRpcOutcome = Exclude<
  RpcOutcome<unknown>,
  { readonly kind: RpcOutcomeKind.Success }
>;

/** How a forward step reacts to a failed attempt. */
export interface StepRules {
  /** Whether the step can be undone: only those before the first forward-only step. */
  readonly undoable: boolean;
  /** Transient reasons that mean the participant made progress. */
  readonly progressReasons: ReadonlySet<string>;
  readonly policy: SuspendPolicy;
}

/** The instance after an attempt and the journal entry written with it. */
export interface StepTransition {
  readonly instance: SagaInstance;
  readonly entry: StepLogEntry;
}

/** Limits of the suspension cycle of a step. */
export interface SuspendPolicy {
  readonly maxSuspendAttempts: number;
  readonly maxSuspendAgeMs: number;
  /** Wait before retrying after the given failed attempt (from 1). */
  readonly backoff: (attempt: number) => number;
}

/**
 * Context of the RPCs of a saga, saved with the instance. Every
 * attempt of every step, also after a recovery, sends the same
 * values, so the participant builds its idempotency key the same way.
 */
export interface SagaRpcContext {
  readonly tenantId?: string;
  readonly actorId?: string;
  readonly traceparent?: string;
}

/** Event that the engine emits. */
export interface SagaEvent {
  readonly kind: SagaEventKind;
  readonly sagaId: string;
  readonly type: string;
  readonly lastErrorCode: string | null;
}

/** Listener of engine events. Errors it throws or rejects with are ignored. */
export type SagaEventListener = (event: SagaEvent) => void | Promise<void>;
