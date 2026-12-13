import { context as otelContext, SpanKind } from '@opentelemetry/api';
import type { Clock, IdGenerator } from '@platform/kernel';
import type {
  LoggerPort,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import {
  RpcOutcome,
  RpcOutcomeKind,
  type RpcOutcomeFactory,
  Deadline,
  DeadlineExceededError,
} from '@platform/primitives';
import type { RpcInvoker } from './rpc-invoker.ts';
import type { Saga, SagaStep } from './saga.ts';
import {
  SagaEventKind,
  SagaSpan,
  SagaSpanAttribute,
  SagaStatus,
  StepDirection,
  StepStatus,
} from '../domain/saga.enum.ts';
import { SagaError, SagaErrorCode } from './saga-error.ts';
import {
  SagaInstance,
  type SagaRpcContext,
  type StepLogEntry,
} from './saga-instance.ts';
import type { SagaSettings } from './saga-settings.ts';
import type { SagaStore } from './saga-store.ts';

/** A run keeps a single lease token throughout its whole execution. */
export interface SagaRun {
  readonly sagaId: string;
  readonly token: string;
}

/** Collaborators of `SagaStepRunner`. */
export interface SagaStepRunnerDeps {
  readonly store: SagaStore;
  readonly invoker: RpcInvoker;
  readonly settings: SagaSettings;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly tracing: Tracing;
  readonly restorer: TraceContextRestorer;
  /** Classifies what the invoker throws. */
  readonly outcomes: RpcOutcomeFactory;
  /** Announces a protocol violation; the manager forwards it to its listeners. */
  readonly publish: (kind: SagaEventKind, instance: SagaInstance) => void;
  readonly logger?: LoggerPort;
}

/** A compensation input a forward entry records, and whether it could be built. */
interface Compensation {
  readonly input: unknown;
  readonly ready: boolean;
}

/**
 * The attempt of a step about to be dispatched: which step, in which direction and against which call. `forward` is the
 * step definition going forward, which builds the compensation the log records; a compensation needs none.
 */
interface StepTarget {
  readonly index: number;
  readonly forward: SagaStep<unknown> | null;
  readonly direction: StepDirection;
  readonly callId: string;
  readonly entry: StepLogEntry | null;
  readonly buildInput: (state: unknown) => unknown;
}

/** A dispatched attempt and what the RPC returned; `instance` is the one written with the dispatch. */
interface StepAttempt {
  readonly instance: SagaInstance;
  readonly dispatched: StepLogEntry;
  readonly outcome: RpcOutcome<unknown>;
}

/** A dispatched and called step, or the instance written when its input could not be built. */
type StepRpc =
  { readonly attempt: StepAttempt } | { readonly halted: SagaInstance };

/** A value built for the input, or the reason it could not be built. */
type Built =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly error: unknown; readonly detail: string };

/**
 * Runs a saga instance under a lease, one step attempt at a time, forward or compensating. Each attempt writes its
 * intent before calling (write-ahead) and its result together with the next state; every write is guarded by the lease
 * token and the version. Forward outcomes (the `RpcOutcome` of `@platform/primitives`):
 * - `success`: applies the output with `onSuccess` and advances.
 * - `business-error`: compensates from the previous step; in a forward-only step, requires intervention.
 * - `transient-failure` and `uncertain`: suspends and retries with the same key and input, never later than the saga
 *   deadline; once the deadline passes or the suspension runs out it compensates including the step. A forward-only
 *   step is retried past the deadline and requires intervention when the suspension runs out. A progress reason
 *   (`progressOn`) repeats without spending suspensions.
 * - `protocol-violation`: compensates including the step (requires intervention if forward-only) and announces it.
 * Each forward entry records its compensation RPC and input, built from the state at dispatch and again after the step
 * succeeds. Compensations read only that record, never the saga definition or process memory, so the sagas service
 * can finish them without the saga's code: `success` moves to the next step to undo, `business-error` and
 * `protocol-violation` end in `CompensationFailed`, and the rest suspend and retry.
 */
export class SagaStepRunner {
  /** Reason for the `protocolViolation` when the invoker returns something that is not an `RpcOutcome`. */
  static readonly INVALID_INVOKER_RESULT = 'invalid-invoker-result';

  private static readonly OUTCOME_KINDS: ReadonlySet<unknown> = new Set(
    Object.values(RpcOutcomeKind),
  );

  constructor(private readonly deps: SagaStepRunnerDeps) {}

  /**
   * New run for `sagaId`, with a token nobody else has.
   * @param sagaId Saga id.
   * @returns The run.
   */
  newRun(sagaId: string): SagaRun {
    return {
      sagaId,
      token: `${this.deps.settings.owner}:${this.deps.ids.next().toString()}`,
    };
  }

  /**
   * Until when a lease taken at `now` lasts.
   * @param now Instant of the lease.
   * @returns The lease end.
   */
  leaseUntil(now: Date): Date {
    return new Date(now.getTime() + this.deps.settings.leaseMs);
  }

  /**
   * Takes the lease of the run.
   * @param run Run to acquire.
   * @throws SagaError `NotFound` if the saga does not exist and `LeaseNotAcquired` if another run holds it.
   */
  async acquire(run: SagaRun): Promise<void> {
    const { store, clock } = this.deps;
    const now = clock.now();
    if (
      await store.tryAcquireLease(
        run.sagaId,
        run.token,
        this.leaseUntil(now),
        now,
      )
    ) {
      return;
    }
    if ((await store.get(run.sagaId)) === null) {
      throw new SagaError(
        SagaErrorCode.NotFound,
        `Saga ${run.sagaId} not found`,
      );
    }
    throw new SagaError(
      SagaErrorCode.LeaseNotAcquired,
      `Saga ${run.sagaId} is leased by another run`,
    );
  }

  /**
   * Releases the lease and logs a failure instead of throwing it: after a failed run the original error is what the
   * caller needs, and after a committed run the result is; a lease left behind expires.
   * @param run Run that holds the lease.
   */
  async releaseQuietly(run: SagaRun): Promise<void> {
    try {
      await this.deps.store.releaseLease(run.sagaId, run.token);
    } catch (error) {
      this.deps.logger?.warn('saga lease release failed', {
        sagaId: run.sagaId,
        error,
      });
    }
  }

  /**
   * Runs attempts until the saga finishes or pauses. A `Suspended` instance is retried only by the first attempt; the
   * following ones stop at the next pause so the caller decides when to come back.
   * @param run Run that holds the lease.
   * @param saga The saga the instance follows.
   * @returns The instance after the last attempt.
   */
  async drive(run: SagaRun, saga: Saga): Promise<SagaInstance> {
    let instance = await this.load(run.sagaId);
    let firstAttempt = true;
    while (
      !instance.isFinished() &&
      (instance.status !== SagaStatus.Suspended || firstAttempt)
    ) {
      const current = instance.withSteps(
        await this.deps.store.steps(instance.id),
      );
      instance =
        current.direction === StepDirection.Forward
          ? await this.forward(run, current, saga)
          : await this.compensate(run, current);
      firstAttempt = false;
    }
    return instance;
  }

  /**
   * Reads an instance with its journal.
   * @param sagaId Saga to read.
   * @returns The instance.
   * @throws SagaError `NotFound`
   */
  async load(sagaId: string): Promise<SagaInstance> {
    const instance = await this.deps.store.get(sagaId);
    if (instance === null) {
      throw new SagaError(SagaErrorCode.NotFound, `Saga ${sagaId} not found`);
    }
    return instance.withSteps(await this.deps.store.steps(sagaId));
  }

  /**
   * Nothing is dispatched after the deadline, but an uncertain step must still be undone. The clock is read after the
   * call: a step that used up its deadline must see the saga deadline already expired.
   */
  private async forward(
    run: SagaRun,
    instance: SagaInstance,
    saga: Saga,
  ): Promise<SagaInstance> {
    const index = instance.currentStep;
    const step = this.stepAt(saga, index);
    const entry = instance.entry(index, StepDirection.Forward);
    const before = this.deps.clock.now();
    if (index < saga.forwardOnlyFrom && instance.deadlinePassed(before)) {
      const uncertain =
        entry?.status === StepStatus.Dispatched ||
        entry?.status === StepStatus.Uncertain;
      return this.commit(
        run,
        instance.startCompensation(
          uncertain ? index : index - 1,
          SagaErrorCode.DeadlineExceeded,
          null,
          before,
        ),
      );
    }
    const call = await this.call(run, instance, {
      index,
      forward: step,
      direction: StepDirection.Forward,
      callId: step.callId,
      entry,
      buildInput: (state) => step.input(state),
    });
    if ('halted' in call) {
      return call.halted;
    }
    const now = this.deps.clock.now();
    const { dispatched, outcome } = call.attempt;
    const at = dispatched.stepIndex;
    const current = call.attempt.instance;
    switch (outcome.kind) {
      case RpcOutcomeKind.Success:
        return this.succeed(run, saga, call.attempt, now);
      case RpcOutcomeKind.BusinessError: {
        const failed = this.finish(dispatched, StepStatus.Failed, outcome.code);
        const next =
          at >= saga.forwardOnlyFrom
            ? current.finish(
                SagaStatus.RequiresIntervention,
                outcome.code,
                null,
                now,
              )
            : current
                .withEntry(failed)
                .startCompensation(at - 1, outcome.code, null, now);
        return this.commit(run, next, failed);
      }
      case RpcOutcomeKind.TransientFailure:
        return this.retry(
          run,
          saga,
          call.attempt,
          SagaErrorCode.TransientFailure,
          outcome.reason,
          now,
        );
      case RpcOutcomeKind.Uncertain:
        return this.retry(
          run,
          saga,
          call.attempt,
          SagaErrorCode.UncertainOutcome,
          outcome.reason,
          now,
        );
      case RpcOutcomeKind.ProtocolViolation:
        return this.violated(run, saga, call.attempt, outcome.reason, now);
      default: {
        const unexpected: never = outcome;
        throw new Error(`Unknown call outcome: ${JSON.stringify(unexpected)}`);
      }
    }
  }

  /**
   * Undoes the current step with the compensation its forward entry recorded. A compensation input that was never
   * built requires intervention. As going forward, the clock is read after the RPC.
   */
  private async compensate(
    run: SagaRun,
    instance: SagaInstance,
  ): Promise<SagaInstance> {
    const index = instance.currentStep;
    const forward = instance.entry(index, StepDirection.Forward);
    const callId = forward?.compensationCallId ?? null;
    if (forward === null || callId === null) {
      throw new SagaError(
        SagaErrorCode.InvalidState,
        `Step ${index} of saga ${run.sagaId} cannot be compensated`,
      );
    }
    const entry = instance.entry(index, StepDirection.Compensate);
    if (entry === null && !forward.compensationReady) {
      return this.commit(
        run,
        instance.finish(
          SagaStatus.RequiresIntervention,
          SagaErrorCode.InputBuildFailed,
          `The compensation input of step ${index} was never built`,
          this.deps.clock.now(),
        ),
      );
    }
    const call = await this.call(run, instance, {
      index,
      forward: null,
      direction: StepDirection.Compensate,
      callId,
      entry,
      buildInput: () => forward.compensationInput,
    });
    if ('halted' in call) {
      return call.halted;
    }
    const now = this.deps.clock.now();
    const { dispatched, outcome, instance: current } = call.attempt;
    switch (outcome.kind) {
      case RpcOutcomeKind.Success: {
        const done = this.finish(dispatched, StepStatus.Succeeded, null);
        return this.commit(
          run,
          current
            .withEntry(done)
            .completeCompensation(dispatched.stepIndex - 1, now),
          done,
        );
      }
      case RpcOutcomeKind.BusinessError:
        return this.commit(
          run,
          current.finish(
            SagaStatus.CompensationFailed,
            outcome.code,
            null,
            now,
          ),
          this.finish(dispatched, StepStatus.Failed, outcome.code),
        );
      case RpcOutcomeKind.TransientFailure:
      case RpcOutcomeKind.Uncertain: {
        const code =
          outcome.kind === RpcOutcomeKind.Uncertain
            ? SagaErrorCode.UncertainOutcome
            : SagaErrorCode.TransientFailure;
        return this.commit(
          run,
          current.suspend(
            code,
            outcome.reason,
            now,
            this.deps.settings.suspendPolicy(),
          ),
          this.finish(dispatched, StepStatus.Uncertain, code),
        );
      }
      case RpcOutcomeKind.ProtocolViolation: {
        const code = SagaErrorCode.ProtocolViolation;
        const saved = await this.commit(
          run,
          current.finish(
            SagaStatus.CompensationFailed,
            code,
            outcome.reason,
            now,
          ),
          this.finish(dispatched, StepStatus.Uncertain, code),
        );
        this.deps.publish(SagaEventKind.ProtocolViolation, saved);
        return saved;
      }
      default: {
        const unexpected: never = outcome;
        throw new Error(`Unknown call outcome: ${JSON.stringify(unexpected)}`);
      }
    }
  }

  /** Applies the output to the state and advances. An output that is not JSON is a protocol violation. */
  private async succeed(
    run: SagaRun,
    saga: Saga,
    attempt: StepAttempt,
    now: Date,
  ): Promise<SagaInstance> {
    const { dispatched, instance, outcome } = attempt;
    const index = dispatched.stepIndex;
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new Error('succeed requires a success outcome');
    }
    let output: unknown;
    try {
      output = SagaInstance.clone(outcome.value);
    } catch (error) {
      return this.violated(
        run,
        saga,
        attempt,
        SagaInstance.errorDetail(error),
        now,
      );
    }
    const finished = this.finish(
      dispatched,
      StepStatus.Succeeded,
      null,
      output,
    );
    let state: unknown;
    try {
      const draft = SagaInstance.clone(instance.state);
      this.stepAt(saga, index).onSuccess(draft, output);
      SagaInstance.assertJson(draft);
      state = SagaInstance.clone(draft);
    } catch (error) {
      this.deps.logger?.error('saga onSuccess rule failed', {
        sagaId: instance.id,
        sagaType: instance.type,
        stepIndex: index,
        direction: StepDirection.Forward,
        error,
      });
      return this.commit(
        run,
        instance.finish(
          SagaStatus.RequiresIntervention,
          SagaErrorCode.StateUpdateFailed,
          SagaInstance.errorDetail(error),
          now,
        ),
        finished,
      );
    }
    const step = this.stepAt(saga, index);
    let done = finished;
    if (step.compensationCallId !== null) {
      const built = this.buildJson(() =>
        step.compensationInput(SagaInstance.clone(state), dispatched.input),
      );
      if (!built.ok) {
        this.deps.logger?.error('saga compensation input could not be built', {
          sagaId: instance.id,
          sagaType: instance.type,
          stepIndex: index,
          error: built.error,
        });
        return this.commit(
          run,
          instance.finish(
            SagaStatus.RequiresIntervention,
            SagaErrorCode.InputBuildFailed,
            built.detail,
            now,
          ),
          finished,
        );
      }
      done = {
        ...finished,
        compensationInput: built.value,
        compensationReady: true,
      };
    }
    return this.commit(
      run,
      instance.completeStep(saga, index, state, now),
      done,
    );
  }

  /**
   * A failure that may or may not have applied and can be retried: suspends and retries with the same key, never later
   * than the saga deadline. In a step that can be undone, a passed deadline or a suspension that runs out undoes the
   * saga including the step; a forward-only step keeps retrying until its suspension runs out.
   */
  private async retry(
    run: SagaRun,
    saga: Saga,
    attempt: StepAttempt,
    code: SagaErrorCode,
    detail: string,
    now: Date,
  ): Promise<SagaInstance> {
    const { dispatched, instance } = attempt;
    const index = dispatched.stepIndex;
    const uncertain = this.finish(dispatched, StepStatus.Uncertain, code);
    const undoable = index < saga.forwardOnlyFrom;
    const policy = this.deps.settings.suspendPolicy();
    const progressed =
      attempt.outcome.kind === RpcOutcomeKind.TransientFailure &&
      this.stepAt(saga, index).progressReasons.has(detail);
    const gaveUp = instance.deadlinePassed(now)
      ? SagaErrorCode.DeadlineExceeded
      : !progressed && instance.suspensionExhausted(now, policy)
        ? SagaErrorCode.RetriesExhausted
        : null;
    if (undoable && gaveUp !== null) {
      return this.commit(
        run,
        instance
          .withEntry(uncertain)
          .startCompensation(index, gaveUp, detail, now),
        uncertain,
      );
    }
    const notAfter = undoable ? instance.deadlineAt : null;
    const next = progressed
      ? instance.continueAfterProgress(code, detail, now, policy, notAfter)
      : instance.suspend(code, detail, now, policy, notAfter);
    return this.commit(run, next, uncertain);
  }

  /**
   * A participant broke the protocol: it may have applied its effect and retrying does not fix it. The saga is undone
   * including the step; in a forward-only step, a person decides. Either way it is announced.
   */
  private async violated(
    run: SagaRun,
    saga: Saga,
    attempt: StepAttempt,
    detail: string,
    now: Date,
  ): Promise<SagaInstance> {
    const { dispatched, instance } = attempt;
    const index = dispatched.stepIndex;
    const code = SagaErrorCode.ProtocolViolation;
    const uncertain = this.finish(dispatched, StepStatus.Uncertain, code);
    const next =
      index < saga.forwardOnlyFrom
        ? instance
            .withEntry(uncertain)
            .startCompensation(index, code, detail, now)
        : instance.finish(SagaStatus.RequiresIntervention, code, detail, now);
    const saved = await this.commit(run, next, uncertain);
    this.deps.publish(SagaEventKind.ProtocolViolation, saved);
    return saved;
  }

  /**
   * Dispatches one attempt and calls the RPC in a `SagaSpan.Step` span, child of the trace in which the step was first
   * dispatched (or of the instance trace), so a retry from another node lands in the same trace.
   */
  private call(
    run: SagaRun,
    instance: SagaInstance,
    target: StepTarget,
  ): Promise<StepRpc> {
    const parent =
      target.entry?.traceparent ?? instance.context?.traceparent ?? undefined;
    return otelContext.with(
      this.deps.restorer.contextFrom(parent, otelContext.active()),
      () =>
        this.deps.tracing.withSpan(
          SagaSpan.Step,
          () =>
            this.dispatchAndInvoke(
              run,
              instance,
              target,
              this.deps.restorer.current() ?? parent,
            ),
          {
            kind: SpanKind.INTERNAL,
            attributes: {
              [SagaSpanAttribute.SagaType]: instance.type,
              [SagaSpanAttribute.SagaId]: instance.id,
              [SagaSpanAttribute.StepIndex]: target.index,
              [SagaSpanAttribute.Direction]: target.direction,
              [SagaSpanAttribute.Call]: target.callId,
            },
          },
        ),
    );
  }

  /**
   * A `Dispatched` entry (the process died after the dispatch) is invoked again as is. Before calling, the lease is
   * renewed past the step `Deadline`; an expired deadline aborts the signal and is `uncertain`.
   */
  private async dispatchAndInvoke(
    run: SagaRun,
    instance: SagaInstance,
    target: StepTarget,
    traceparent: string | undefined,
  ): Promise<StepRpc> {
    const pending =
      target.entry?.status === StepStatus.Dispatched
        ? { dispatched: target.entry, current: instance }
        : await this.dispatch(run, instance, target, traceparent);
    if ('halted' in pending) {
      return pending;
    }
    const { dispatched, current } = pending;
    const { settings, clock, store } = this.deps;
    const deadline = Deadline.after(settings.maxStepDurationMs, clock);
    const renewed = await store.renewLease(
      run.sagaId,
      run.token,
      new Date(deadline.atMs + settings.leaseMs - settings.maxStepDurationMs),
    );
    if (!renewed) {
      throw new SagaError(
        SagaErrorCode.LeaseLost,
        `Lease on saga ${run.sagaId} was lost`,
      );
    }
    const context: SagaRpcContext = {
      ...current.context,
      ...(traceparent !== undefined && { traceparent }),
    };
    const outcome = await this.invoke(
      target.callId,
      dispatched.input,
      dispatched.idempotencyKey,
      deadline,
      context,
    );
    return { attempt: { instance: current, dispatched, outcome } };
  }

  /**
   * Writes the dispatch. A first attempt builds its input on a copy of the state (if it cannot, the saga requires
   * intervention with `InputBuildFailed`); any other attempt reuses the saved input, so the participant receives the
   * same input and the same key.
   */
  private async dispatch(
    run: SagaRun,
    instance: SagaInstance,
    target: StepTarget,
    traceparent: string | undefined,
  ): Promise<
    | { readonly dispatched: StepLogEntry; readonly current: SagaInstance }
    | { readonly halted: SagaInstance }
  > {
    const { index, forward, direction, callId, entry } = target;
    let input: unknown;
    let compensation: Compensation = { input: undefined, ready: false };
    if (entry === null) {
      const built = this.buildJson(() =>
        target.buildInput(SagaInstance.clone(instance.state)),
      );
      if (!built.ok) {
        this.deps.logger?.error('saga step input could not be built', {
          sagaId: instance.id,
          sagaType: instance.type,
          stepIndex: index,
          direction,
          error: built.error,
        });
        const halted = await this.commit(
          run,
          instance.finish(
            SagaStatus.RequiresIntervention,
            SagaErrorCode.InputBuildFailed,
            built.detail,
            this.deps.clock.now(),
          ),
        );
        return { halted };
      }
      input = built.value;
      compensation = this.dispatchCompensation(instance, forward, input);
    } else {
      input = entry.input;
      compensation = {
        input: entry.compensationInput,
        ready: entry.compensationReady,
      };
    }
    const now = this.deps.clock.now();
    const dispatched: StepLogEntry = {
      sagaId: instance.id,
      stepIndex: index,
      callId,
      direction,
      status: StepStatus.Dispatched,
      idempotencyKey: SagaInstance.stepKey(instance.id, index, direction),
      input,
      output: undefined,
      errorCode: null,
      traceparent: entry?.traceparent ?? traceparent ?? null,
      startedAt: now,
      finishedAt: null,
      forwardOnly: forward?.forwardOnly ?? false,
      compensationCallId: forward?.compensationCallId ?? null,
      compensationInput: compensation.input,
      compensationReady: compensation.ready,
    };
    const stored = await this.deps.store.dispatchStep({
      instance: instance.recordDispatch(direction, now),
      expectedVersion: instance.version,
      leaseToken: run.token,
      step: dispatched,
    });
    return {
      dispatched,
      current: stored.withSteps(instance.withEntry(dispatched).steps),
    };
  }

  /**
   * Calls the RPC within its deadline. An expired deadline is an uncertain result: the RPC may have applied even
   * though its response is no longer awaited. A thrown error is classified with `outcomes.fromError`.
   */
  private async invoke(
    callId: string,
    input: unknown,
    idempotencyKey: string,
    deadline: Deadline,
    context: SagaRpcContext,
  ): Promise<RpcOutcome<unknown>> {
    try {
      const result = await deadline.race((signal) =>
        this.deps.invoker.invoke(callId, input, idempotencyKey, {
          signal,
          deadline,
          context,
        }),
      );
      const kind =
        typeof result === 'object' && result !== null
          ? (result as { kind?: unknown }).kind
          : undefined;
      return SagaStepRunner.OUTCOME_KINDS.has(kind)
        ? (result as RpcOutcome<unknown>)
        : RpcOutcome.protocolViolation(SagaStepRunner.INVALID_INVOKER_RESULT);
    } catch (error) {
      if (error instanceof DeadlineExceededError) {
        return RpcOutcome.uncertain(
          `timed out after ${this.deps.settings.maxStepDurationMs} ms`,
        );
      }
      return this.deps.outcomes.fromError(error);
    }
  }

  /** Guarded write of a transition, with its journal entry if any. */
  private commit(
    run: SagaRun,
    instance: SagaInstance,
    step?: StepLogEntry,
  ): Promise<SagaInstance> {
    return this.deps.store.commitStep({
      instance,
      expectedVersion: instance.version,
      leaseToken: run.token,
      ...(step !== undefined && { step }),
    });
  }

  /** The entry with its result: status, error code, output and `finishedAt` from the clock. */
  private finish(
    dispatched: StepLogEntry,
    status: StepStatus,
    errorCode: string | null,
    output?: unknown,
  ): StepLogEntry {
    return {
      ...dispatched,
      status,
      output,
      errorCode,
      finishedAt: this.deps.clock.now(),
    };
  }

  /**
   * The compensation input a forward step records at dispatch, from the state before it runs; not ready when the step
   * has no compensation or the input cannot be built yet, as when it needs what the step returns.
   */
  private dispatchCompensation(
    instance: SagaInstance,
    forward: SagaStep<unknown> | null,
    input: unknown,
  ): Compensation {
    if (forward === null || forward.compensationCallId === null) {
      return { input: undefined, ready: false };
    }
    const built = this.buildJson(() =>
      forward.compensationInput(SagaInstance.clone(instance.state), input),
    );
    return built.ok
      ? { input: built.value, ready: true }
      : { input: undefined, ready: false };
  }

  private buildJson(build: () => unknown): Built {
    try {
      const value = build();
      SagaInstance.assertJson(value);
      return { ok: true, value: SagaInstance.clone(value) };
    } catch (error) {
      return { ok: false, error, detail: SagaInstance.errorDetail(error) };
    }
  }

  private stepAt(saga: Saga, index: number): SagaStep<unknown> {
    const step = saga.steps[index];
    if (step === undefined) {
      throw new SagaError(
        SagaErrorCode.InvalidDefinition,
        `Saga "${saga.type}" has no step ${index}`,
      );
    }
    return step;
  }
}
