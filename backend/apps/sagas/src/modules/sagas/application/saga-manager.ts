import { context as otelContext, SpanKind } from '@opentelemetry/api';
import type { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import type { RpcResolver, ContractRegistry } from '@platform/internal-api';
import {
  AlarmMetric,
  type AlarmMetricsPort,
  type LoggerPort,
  type RequestContextStore,
  type TenantContext,
  type TraceContextRestorer,
  type Tracing,
} from '@platform/observability';
import {
  Deadline,
  DeadlineExceededError,
  RpcOutcome,
  RpcOutcomeKind,
  type RpcOutcomeFactory,
} from '@platform/primitives';
import type { RpcInvoker } from './rpc-invoker.ts';
import type { Saga, SagaClass, SagaStep } from './saga.ts';
import {
  SagaEventKind,
  SagaIssueCode,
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
  type SagaEvent,
  type SagaEventListener,
  type StepLogEntry,
} from './saga-instance.ts';
import type { SagaSettings } from './saga-settings.ts';
import type {
  SagaDirectoryEntry,
  SagaStore,
  TrackedSagaView,
} from './saga-store.ts';
import type { SagaIntervention } from '@contracts/sagas';

/** What a saga starts with. */
export interface SagaStart<TState> {
  readonly state: TState;
  /** Instance id, a UUID. Defaults to a new UUIDv7. */
  readonly sagaId?: string;
  /** Tenant in whose shard the saga lives and on whose behalf it calls. Defaults to the current request's. */
  readonly tenantId?: string;
  /**
   * Who requests the saga: it acts as them, only they can follow it with `view`, and its id is its idempotency key.
   */
  readonly requestedBy?: string;
  /** Budget from the start; it can only shorten the saga's `maxLifetimeMs`. */
  readonly deadlineMs?: number;
  /**
   * A start with a key already used returns that instance, as long as it has the same type and initial state;
   * otherwise `IdempotencyKeyConflict`.
   */
  readonly idempotencyKey?: string;
  /** W3C traceparent the steps continue. Defaults to the active span. */
  readonly traceparent?: string;
}

/** Collaborators of `SagaManager`. */
export interface SagaManagerDeps {
  readonly store: SagaStore;
  readonly invoker: RpcInvoker;
  readonly settings: SagaSettings;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly tracing: Tracing;
  readonly restorer: TraceContextRestorer;
  /** Classifies what the invoker throws. */
  readonly outcomes: RpcOutcomeFactory;
  readonly resolver: RpcResolver;
  /** Calls the steps call, to validate the sagas against them. */
  readonly contracts?: ContractRegistry;
  /** Without it, the RPCs' context is only what the start passes. */
  readonly requestContext?: RequestContextStore;
  /** With it, a saga is created and run with its tenant in the request context, which the store routes by. */
  readonly tenants?: TenantContext;
  /** With it, a saga started inside an open transaction runs after the commit. */
  readonly transactions?: TransactionManager;
  /** With it, every saga that stops for a person counts `SagasAwaitingIntervention`. */
  readonly alarms?: AlarmMetricsPort;
  readonly logger?: LoggerPort;
}

/** A step attempt about to be dispatched. `step` is the definition going forward; an attempt sent from the log alone, and a compensation, have none. */
interface StepCall {
  readonly direction: StepDirection;
  readonly callId: string;
  readonly step: SagaStep<unknown> | null;
  readonly input: (state: unknown) => unknown;
}

/** A dispatched attempt and what its call returned; `instance` is the one written with the dispatch. */
interface StepAttempt {
  readonly instance: SagaInstance;
  readonly dispatched: StepLogEntry;
  readonly outcome: RpcOutcome<unknown>;
}

/** A write of the instance, with the journal entry that goes with it, if any. */
interface StepWrite {
  readonly instance: SagaInstance;
  readonly entry?: StepLogEntry;
}

/** What a forward entry records so the step can be undone, or sent again, from the log alone. */
type CompensationRecord = Pick<
  StepLogEntry,
  | 'forwardOnly'
  | 'compensationCallId'
  | 'compensationInput'
  | 'compensationReady'
>;

/** A value built for an input, or the reason it could not be built. */
type Built =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly error: unknown; readonly detail: string };

/**
 * The one entry point to sagas: modules `register` their sagas, a use case `start`s one by its class and the saga
 * runs until it finishes or pauses; `SagaRecoveryJob` `resume`s the paused ones. A requester follows their saga with
 * `view`. Listeners hear when a saga completes, is undone, suspends or stops for a person.
 *
 * A run holds the saga's lease and moves one step attempt at a time. Each attempt writes its intent before calling
 * (write-ahead) and its result together with the next state; every write is guarded by the lease token and the
 * version. `SagaInstance` decides where each outcome leads. Each forward entry records its compensation call and
 * input, so compensations read only the log, never the saga definition: the sagas service can finish them without
 * the saga's code.
 *
 * ```ts
 * await this.sagas.start(TenantOnboardingSaga, { sagaId, tenantId, requestedBy: owner.userId, state });
 * ```
 */
export class SagaManager {
  /** Reason for the `protocolViolation` when the invoker returns something that is not an `RpcOutcome`. */
  static readonly INVALID_INVOKER_RESULT = 'invalid-invoker-result';

  private static readonly OUTCOME_KINDS: ReadonlySet<unknown> = new Set(
    Object.values(RpcOutcomeKind),
  );

  /** The record of a compensation entry, or of a step that cannot be undone. */
  private static readonly NO_COMPENSATION: CompensationRecord = {
    forwardOnly: false,
    compensationCallId: null,
    compensationInput: undefined,
    compensationReady: false,
  };

  private static readonly NO_REASONS: ReadonlySet<string> = new Set();

  /** Statuses in which the saga no longer changes anything. */
  private static readonly FINISHED: ReadonlySet<SagaStatus> = new Set([
    SagaStatus.Completed,
    SagaStatus.Compensated,
    SagaStatus.CompensationFailed,
    SagaStatus.Resolved,
  ]);

  /** Finished successfully, fully undone or settled by a person: nothing is left half done. */
  private static readonly SETTLED: ReadonlySet<SagaStatus> = new Set([
    SagaStatus.Completed,
    SagaStatus.Compensated,
    SagaStatus.Resolved,
  ]);

  /** The event a saga announces when it reaches each status. */
  private static readonly EVENTS: ReadonlyMap<SagaStatus, SagaEventKind> =
    new Map([
      [SagaStatus.Completed, SagaEventKind.Completed],
      [SagaStatus.Compensated, SagaEventKind.Compensated],
      [SagaStatus.CompensationFailed, SagaEventKind.CompensationFailed],
      [SagaStatus.RequiresIntervention, SagaEventKind.RequiresIntervention],
      [SagaStatus.Suspended, SagaEventKind.Suspended],
    ]);

  /** Events of a saga that waits for a person. */
  private static readonly STOPPED: ReadonlySet<SagaEventKind> = new Set([
    SagaEventKind.RequiresIntervention,
    SagaEventKind.CompensationFailed,
  ]);

  private readonly pending: Saga[] = [];
  private sagas: ReadonlyMap<string, Saga> | null = null;
  private readonly typeByClass = new Map<unknown, string>();
  private readonly listeners = new Set<SagaEventListener>();

  constructor(private readonly deps: SagaManagerDeps) {}

  /**
   * Adds sagas before the manager is sealed.
   * @param sagas Sagas to run.
   * @throws SagaError `InvalidConfiguration` if it is already sealed.
   */
  register(...sagas: readonly Saga[]): void {
    if (this.sagas !== null) {
      throw new SagaError(
        SagaErrorCode.InvalidConfiguration,
        'Sagas cannot be registered after the manager was sealed',
      );
    }
    this.pending.push(...sagas);
  }

  /**
   * The types of the registered sagas: the ones this manager can run.
   * @returns The types.
   */
  types(): readonly string[] {
    this.seal();
    return [...(this.sagas as ReadonlyMap<string, Saga>).keys()];
  }

  /**
   * Compiles and validates every registered saga at once, so an invalid saga fails at startup and not with its first
   * instance. It is idempotent.
   * @throws SagaError `InvalidDefinition` for a repeated type or any issue; `MissingCompensation` from compilation.
   */
  seal(): void {
    if (this.sagas !== null) {
      return;
    }
    const { resolver, settings, contracts } = this.deps;
    const sagas = new Map<string, Saga>();
    for (const saga of this.pending) {
      saga.compile(resolver);
      if (sagas.has(saga.type)) {
        throw new SagaError(
          SagaErrorCode.InvalidDefinition,
          `Saga "${saga.type}" is declared more than once`,
          { details: { code: SagaIssueCode.TypeMismatch } },
        );
      }
      sagas.set(saga.type, saga);
      this.typeByClass.set(saga.constructor, saga.type);
    }
    const issues = [...sagas.values()].flatMap((saga) =>
      saga.issues(resolver, {
        maxStepDurationMs: settings.maxStepDurationMs,
        lifetimeLimitMs: settings.lifetimeLimitMs(),
        ...(contracts === undefined ? {} : { contracts }),
      }),
    );
    if (issues.length > 0) {
      throw new SagaError(
        SagaErrorCode.InvalidDefinition,
        `Invalid sagas:\n${issues.map((issue) => `  ${issue.message}`).join('\n')}`,
        { details: { issues } },
      );
    }
    this.sagas = sagas;
  }

  /**
   * The registered saga of a type. Seals the manager if it is not sealed yet.
   * @param type Saga type.
   * @returns The saga.
   * @throws SagaError `UnknownDefinition`
   */
  get(type: string): Saga {
    this.seal();
    const saga = this.sagas?.get(type);
    if (saga === undefined) {
      throw new SagaError(
        SagaErrorCode.UnknownDefinition,
        `No saga registered as "${type}"`,
      );
    }
    return saga;
  }

  /**
   * The type a saga class was registered with.
   * @param saga Saga class.
   * @returns The type.
   * @throws SagaError `UnknownDefinition`
   */
  typeOf<TState>(saga: SagaClass<TState>): string {
    this.seal();
    const type = this.typeByClass.get(saga);
    if (type === undefined) {
      throw new SagaError(
        SagaErrorCode.UnknownDefinition,
        `No saga registered for ${saga.name}`,
      );
    }
    return type;
  }

  /**
   * Subscribes an event listener. A listener failure never affects the saga: it is only logged.
   * @param listener Event listener.
   * @returns The function that removes it.
   */
  onEvent(listener: SagaEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Creates an instance and runs it until it pauses or finishes. The store records it with the actor of its context
   * as requester. Inside an open transaction the instance is created with it and returned in `Running`, and the steps
   * run after the commit, because a remote call made inside a transaction that is later rolled back would leave effects
   * without a log to compensate them. The instance is written and run with the tenant of its context. If the run fails
   * after the commit, the lease expires and `SagaRecoveryJob` resumes it.
   * @param saga Saga class.
   * @param start Initial state, id, tenant, requester, deadline and idempotency key.
   * @returns The instance.
   * @throws SagaError `UnknownDefinition`, `InvalidState` (non-JSON state), `IdempotencyKeyConflict`.
   */
  async start<TState>(
    saga: SagaClass<TState>,
    start: SagaStart<TState>,
  ): Promise<SagaInstance> {
    const type = this.typeOf(saga);
    SagaInstance.assertJson(start.state);
    const context = this.contextOf(start);
    SagaInstance.assertJson(context);
    const sagaId = start.sagaId ?? this.deps.ids.next().toString();
    const tracked =
      start.requestedBy !== undefined && context.tenantId !== undefined;
    const key = start.idempotencyKey ?? (tracked ? sagaId : null);
    return this.inTenantOf(context, () =>
      this.create(type, sagaId, key, start, context),
    );
  }

  /**
   * Continues a saga from its log.
   * @param sagaId Saga to resume.
   * @returns The instance after the run.
   * @throws SagaError `NotFound`, `LeaseNotAcquired`, `LeaseLost`.
   */
  async resume(sagaId: string): Promise<SagaInstance> {
    return this.execute(sagaId, await this.acquire(sagaId), true);
  }

  /**
   * Finishes a saga its owner left unfinished from what its log recorded, without its definition, as the sagas
   * service does for any type. A saga going forward is undone from its last finished step, including a dispatched or
   * uncertain one, with `Abandoned`; in its forward-only steps, the recorded step is sent again and, once it is done,
   * the saga completes if it was the last step and otherwise asks for intervention with `StepNotRecorded`. A
   * compensating saga keeps compensating. A saga that is not abandoned for `graceMs`, or that someone else moved
   * before the lease was taken, is left alone.
   * @param sagaId Saga to finish.
   * @param graceMs How long the owner had to pick the saga up again.
   * @returns The instance after the run, or as it was when it is left alone.
   * @throws SagaError `NotFound`, `LeaseNotAcquired`, `LeaseLost`.
   */
  async recover(sagaId: string, graceMs: number): Promise<SagaInstance> {
    const seen = await this.load(sagaId);
    if (!seen.abandoned(this.deps.clock.now(), graceMs)) {
      return seen;
    }
    const token = await this.acquire(sagaId);
    const current = await this.load(sagaId);
    if (current.version !== seen.version) {
      await this.release(sagaId, token);
      return current;
    }
    return this.execute(sagaId, token, false);
  }

  /**
   * Applies an operator's decision to a saga that stopped for a person, under its lease (`SagaInstance.intervene`).
   * A retried or compensating saga is left without a lease, so its owner's recovery job runs it at once.
   * @param sagaId Saga to act on.
   * @param intervention What the operator decided.
   * @param reason Why.
   * @returns The instance afterwards.
   * @throws SagaError `NotFound`, `LeaseNotAcquired`, `InvalidState`.
   */
  async intervene(
    sagaId: string,
    intervention: SagaIntervention,
    reason: string,
  ): Promise<SagaInstance> {
    const token = await this.acquire(sagaId);
    try {
      const current = await this.load(sagaId);
      const saved = await this.commit(token, {
        instance: current.intervene(
          intervention,
          reason,
          this.deps.clock.now(),
        ),
      });
      this.announceChange(current, saved);
      return saved;
    } finally {
      await this.release(sagaId, token);
    }
  }

  /**
   * Whether a requested saga can still change something: it runs, waits for a retry, compensates or asks for
   * intervention. A saga that never got to start is not in progress.
   * @param sagaId Saga to check.
   * @returns `true` when in progress.
   */
  async isUnsettled(sagaId: string): Promise<boolean> {
    const found = await this.requested(sagaId);
    return found !== null && !SagaManager.SETTLED.has(found.instance.status);
  }

  /**
   * Reads the status of a saga for the one who requested it.
   * @param sagaId Saga to read.
   * @param requestedBy Who asks; anyone else reads nothing.
   * @returns The view, or `null` if the saga does not exist or someone else requested it.
   */
  async view(
    sagaId: string,
    requestedBy: string,
  ): Promise<TrackedSagaView | null> {
    const found = await this.requested(sagaId);
    return found?.entry.requestedBy === requestedBy
      ? SagaManager.viewOf(found)
      : null;
  }

  /**
   * Reads the status of a saga, whoever requested it.
   * @param sagaId Saga to read.
   * @returns The view, or `null` if the saga does not exist.
   */
  async find(sagaId: string): Promise<TrackedSagaView | null> {
    const found = await this.requested(sagaId);
    return found === null ? null : SagaManager.viewOf(found);
  }

  private static viewOf({
    entry,
    instance,
  }: {
    readonly entry: SagaDirectoryEntry;
    readonly instance: SagaInstance;
  }): TrackedSagaView {
    return {
      sagaId: instance.id,
      type: entry.type,
      status: instance.status,
      startedAt: instance.createdAt,
      finishedAt: SagaManager.FINISHED.has(instance.status)
        ? instance.updatedAt
        : null,
    };
  }

  private async requested(sagaId: string): Promise<{
    readonly entry: SagaDirectoryEntry;
    readonly instance: SagaInstance;
  } | null> {
    const entry = await this.deps.store.entry(sagaId);
    const instance =
      entry === null
        ? null
        : await this.deps.store.forTenant(entry.tenantId).get(sagaId);
    return entry === null || instance === null ? null : { entry, instance };
  }

  private async create(
    type: string,
    sagaId: string,
    key: string | null,
    start: SagaStart<unknown>,
    context: SagaRpcContext,
  ): Promise<SagaInstance> {
    const { store, clock } = this.deps;
    const digest = SagaInstance.digest(start.state);
    if (key !== null) {
      const existing = await store.findByIdempotencyKey(key);
      if (existing !== null) {
        return existing.reusableFor(type, digest);
      }
    }
    const now = clock.now();
    const token = this.newToken();
    const saga = this.get(type);
    const lifetimeMs = Math.min(
      saga.maxLifetimeMs,
      start.deadlineMs ?? Number.POSITIVE_INFINITY,
    );
    const instance = SagaInstance.start({
      id: sagaId,
      type,
      idempotencyKey: key,
      state: SagaInstance.clone(start.state),
      stepCount: saga.steps.length,
      inputDigest: digest,
      context,
      leaseToken: token,
      leaseUntil: this.leaseUntil(now),
      deadlineAt: new Date(now.getTime() + lifetimeMs),
      now,
    });
    try {
      await store.create(instance);
    } catch (error) {
      const raced =
        key !== null &&
        error instanceof SagaError &&
        error.code === SagaErrorCode.DuplicateSaga
          ? await store.findByIdempotencyKey(key)
          : null;
      if (raced === null) {
        throw error;
      }
      return raced.reusableFor(type, digest);
    }
    const transactions = this.deps.transactions;
    if (transactions?.isInTransaction() === true) {
      transactions.afterCommit(async () => {
        await this.inTenantOf(context, () => this.execute(sagaId, token, true));
      });
      return instance;
    }
    return this.execute(sagaId, token, true);
  }

  /**
   * Runs the saga under the lease `token` holds until it finishes or pauses, with its registered definition or, when
   * `withDefinition` is `false`, from its log alone. Only a state change made by this run is announced. The lease is
   * released quietly: the run is already committed, and a lease that stays expires.
   */
  private async execute(
    sagaId: string,
    token: string,
    withDefinition: boolean,
  ): Promise<SagaInstance> {
    const before = await this.load(sagaId);
    try {
      await this.runSteps(
        before,
        token,
        withDefinition ? this.get(before.type) : null,
      );
    } finally {
      await this.release(sagaId, token);
    }
    const final = await this.load(sagaId);
    this.announceChange(before, final);
    return final;
  }

  /**
   * Runs attempts until the saga finishes or pauses. A `Suspended` instance is retried only by the first attempt; the
   * following ones stop at the next pause so the caller decides when to come back.
   */
  private async runSteps(
    instance: SagaInstance,
    token: string,
    saga: Saga | null,
  ): Promise<void> {
    let current = instance;
    let firstAttempt = true;
    while (
      !current.isFinished() &&
      (current.status !== SagaStatus.Suspended || firstAttempt)
    ) {
      const logged = current.withSteps(await this.deps.store.steps(current.id));
      if (logged.direction === StepDirection.Compensate) {
        current = await this.compensate(token, logged);
      } else {
        current =
          saga === null
            ? await this.abandon(token, logged)
            : await this.forward(token, logged, saga);
      }
      firstAttempt = false;
    }
  }

  /**
   * One forward attempt with the step's definition. Nothing is dispatched after the deadline in a step that can be
   * undone, but an uncertain step is still undone.
   */
  private async forward(
    token: string,
    instance: SagaInstance,
    saga: Saga,
  ): Promise<SagaInstance> {
    const index = instance.currentStep;
    const step = saga.steps[index];
    if (step === undefined) {
      throw new SagaError(
        SagaErrorCode.InvalidDefinition,
        `Saga "${saga.type}" has no step ${index}`,
      );
    }
    const undoable = index < saga.forwardOnlyFrom;
    const now = this.deps.clock.now();
    if (undoable && instance.deadlinePassed(now)) {
      return this.commit(token, {
        instance: instance.undo(SagaErrorCode.DeadlineExceeded, now),
      });
    }
    const attempt = await this.attempt(token, instance, {
      direction: StepDirection.Forward,
      callId: step.callId,
      step,
      input: (state) => step.input(state),
    });
    return attempt instanceof SagaInstance
      ? attempt
      : this.afterForward(token, attempt, step, undoable);
  }

  /** One forward move from the log alone: undo the saga, or send its recorded forward-only step again. */
  private async abandon(
    token: string,
    instance: SagaInstance,
  ): Promise<SagaInstance> {
    const index = instance.currentStep;
    const entry = instance.entry(index, StepDirection.Forward);
    if (entry?.forwardOnly === true) {
      return this.resend(token, instance, entry);
    }
    const now = this.deps.clock.now();
    const previous =
      index === 0 ? null : instance.entry(index - 1, StepDirection.Forward);
    if (entry === null && previous?.forwardOnly === true) {
      return this.commit(token, {
        instance: instance.finish(
          SagaStatus.RequiresIntervention,
          SagaErrorCode.StepNotRecorded,
          `Step ${index} was never recorded`,
          now,
        ),
      });
    }
    return this.commit(token, {
      instance: instance.undo(SagaErrorCode.Abandoned, now),
    });
  }

  /** Sends a recorded forward-only step again with its recorded input and key; a next step it never recorded stops the saga. */
  private async resend(
    token: string,
    instance: SagaInstance,
    entry: StepLogEntry,
  ): Promise<SagaInstance> {
    const index = instance.currentStep;
    const attempt = await this.attempt(token, instance, {
      direction: StepDirection.Forward,
      callId: entry.callId,
      step: null,
      input: () => entry.input,
    });
    if (attempt instanceof SagaInstance) {
      return attempt;
    }
    const next = await this.afterForward(token, attempt, null, false);
    if (next.status !== SagaStatus.Running || next.currentStep === index) {
      return next;
    }
    return this.commit(token, {
      instance: next.finish(
        SagaStatus.RequiresIntervention,
        SagaErrorCode.StepNotRecorded,
        `Step ${next.currentStep} was never recorded`,
        this.deps.clock.now(),
      ),
    });
  }

  /** Undoes the current step with the compensation its forward entry recorded; one never built requires intervention. */
  private async compensate(
    token: string,
    instance: SagaInstance,
  ): Promise<SagaInstance> {
    const index = instance.currentStep;
    const forward = instance.entry(index, StepDirection.Forward);
    const callId = forward?.compensationCallId ?? null;
    if (forward === null || callId === null) {
      throw new SagaError(
        SagaErrorCode.InvalidState,
        `Step ${index} of saga ${instance.id} cannot be compensated`,
      );
    }
    if (
      instance.entry(index, StepDirection.Compensate) === null &&
      !forward.compensationReady
    ) {
      return this.commit(token, {
        instance: instance.finish(
          SagaStatus.RequiresIntervention,
          SagaErrorCode.InputBuildFailed,
          `The compensation input of step ${index} was never built`,
          this.deps.clock.now(),
        ),
      });
    }
    const attempt = await this.attempt(token, instance, {
      direction: StepDirection.Compensate,
      callId,
      step: null,
      input: () => forward.compensationInput,
    });
    if (attempt instanceof SagaInstance) {
      return attempt;
    }
    const { outcome } = attempt;
    return this.commit(
      token,
      attempt.instance.afterCompensation(
        attempt.dispatched,
        outcome,
        this.deps.clock.now(),
        this.deps.settings.suspendPolicy(),
      ),
      outcome.kind === RpcOutcomeKind.ProtocolViolation,
    );
  }

  /**
   * Writes where a forward attempt leads. The clock is read after the call: a step that used up its deadline must see
   * the saga deadline already expired. An output that is not JSON is a protocol violation.
   */
  private async afterForward(
    token: string,
    attempt: StepAttempt,
    step: SagaStep<unknown> | null,
    undoable: boolean,
  ): Promise<SagaInstance> {
    const now = this.deps.clock.now();
    const outcome = SagaManager.withJsonOutput(attempt.outcome);
    if (outcome.kind === RpcOutcomeKind.Success) {
      return this.commit(
        token,
        this.succeeded(attempt, outcome.value, step, now),
      );
    }
    return this.commit(
      token,
      attempt.instance.afterFailedStep(attempt.dispatched, outcome, now, {
        undoable,
        progressReasons: step?.progressReasons ?? SagaManager.NO_REASONS,
        policy: this.deps.settings.suspendPolicy(),
      }),
      outcome.kind === RpcOutcomeKind.ProtocolViolation,
    );
  }

  /**
   * Applies the output to the state with `onSuccess`, rebuilds the compensation input from the new state and
   * advances. Without the step definition the state and the recorded compensation stay as they are.
   */
  private succeeded(
    attempt: StepAttempt,
    output: unknown,
    step: SagaStep<unknown> | null,
    now: Date,
  ): StepWrite {
    const { instance, dispatched } = attempt;
    const index = dispatched.stepIndex;
    const entry = SagaInstance.closed(
      dispatched,
      StepStatus.Succeeded,
      null,
      now,
      output,
    );
    if (step === null) {
      return {
        instance: instance.completeStep(index, instance.state, now),
        entry,
      };
    }
    const state = this.buildJson(() => {
      const draft = SagaInstance.clone(instance.state);
      step.onSuccess(draft, output);
      return draft;
    });
    if (!state.ok) {
      this.logFailure('saga onSuccess rule failed', instance, state.error);
      return {
        instance: instance.finish(
          SagaStatus.RequiresIntervention,
          SagaErrorCode.StateUpdateFailed,
          state.detail,
          now,
        ),
        entry,
      };
    }
    const next = instance.completeStep(index, state.value, now);
    if (step.compensationCallId === null) {
      return { instance: next, entry };
    }
    const built = this.buildJson(() =>
      step.compensationInput(SagaInstance.clone(state.value), dispatched.input),
    );
    if (!built.ok) {
      this.logFailure(
        'saga compensation input could not be built',
        instance,
        built.error,
      );
      return {
        instance: instance.finish(
          SagaStatus.RequiresIntervention,
          SagaErrorCode.InputBuildFailed,
          built.detail,
          now,
        ),
        entry,
      };
    }
    return {
      instance: next,
      entry: {
        ...entry,
        compensationInput: built.value,
        compensationReady: true,
      },
    };
  }

  /**
   * Dispatches the current step and calls it, in a `SagaSpan.Step` span child of the trace in which the step was first
   * dispatched (or of the instance trace), so a retry from another node lands in the same trace. A `Dispatched` entry
   * (the process died after the dispatch) is called again as it is.
   * @returns The attempt, or the instance written when its input could not be built.
   */
  private attempt(
    token: string,
    instance: SagaInstance,
    call: StepCall,
  ): Promise<StepAttempt | SagaInstance> {
    const { restorer, tracing } = this.deps;
    const index = instance.currentStep;
    const entry = instance.entry(index, call.direction);
    const parent =
      entry?.traceparent ?? instance.context?.traceparent ?? undefined;
    return otelContext.with(
      restorer.contextFrom(parent, otelContext.active()),
      () =>
        tracing.withSpan(
          SagaSpan.Step,
          async () => {
            const traceparent = restorer.current() ?? parent;
            const pending =
              entry?.status === StepStatus.Dispatched
                ? { instance, dispatched: entry }
                : await this.dispatch(
                    token,
                    instance,
                    call,
                    entry,
                    traceparent,
                  );
            if (pending instanceof SagaInstance) {
              return pending;
            }
            const outcome = await this.invoke(
              token,
              pending.instance,
              pending.dispatched,
              traceparent,
            );
            return { ...pending, outcome };
          },
          {
            kind: SpanKind.INTERNAL,
            attributes: {
              [SagaSpanAttribute.SagaType]: instance.type,
              [SagaSpanAttribute.SagaId]: instance.id,
              [SagaSpanAttribute.StepIndex]: index,
              [SagaSpanAttribute.Direction]: call.direction,
              [SagaSpanAttribute.Call]: call.callId,
            },
          },
        ),
    );
  }

  /**
   * Writes the dispatch. A first attempt builds its input on a copy of the state (if it cannot, the saga requires
   * intervention with `InputBuildFailed`) and, going forward, the compensation input from the state before the step
   * runs; any other attempt reuses what the entry saved, so the participant receives the same input and the same key.
   */
  private async dispatch(
    token: string,
    instance: SagaInstance,
    call: StepCall,
    entry: StepLogEntry | null,
    traceparent: string | undefined,
  ): Promise<
    | { readonly instance: SagaInstance; readonly dispatched: StepLogEntry }
    | SagaInstance
  > {
    const index = instance.currentStep;
    let input: unknown;
    let record: CompensationRecord;
    if (entry === null) {
      const built = this.buildJson(() =>
        call.input(SagaInstance.clone(instance.state)),
      );
      if (!built.ok) {
        this.logFailure(
          'saga step input could not be built',
          instance,
          built.error,
        );
        return this.commit(token, {
          instance: instance.finish(
            SagaStatus.RequiresIntervention,
            SagaErrorCode.InputBuildFailed,
            built.detail,
            this.deps.clock.now(),
          ),
        });
      }
      input = built.value;
      record = this.compensationAtDispatch(instance, call.step, input);
    } else {
      input = entry.input;
      record = entry;
    }
    const now = this.deps.clock.now();
    const dispatched: StepLogEntry = {
      sagaId: instance.id,
      stepIndex: index,
      callId: call.callId,
      direction: call.direction,
      status: StepStatus.Dispatched,
      idempotencyKey: SagaInstance.stepKey(instance.id, index, call.direction),
      input,
      output: undefined,
      errorCode: null,
      traceparent: entry?.traceparent ?? traceparent ?? null,
      startedAt: now,
      finishedAt: null,
      forwardOnly: record.forwardOnly,
      compensationCallId: record.compensationCallId,
      compensationInput: record.compensationInput,
      compensationReady: record.compensationReady,
    };
    const stored = await this.deps.store.dispatchStep({
      instance: instance.recordDispatch(call.direction, now),
      expectedVersion: instance.version,
      leaseToken: token,
      step: dispatched,
    });
    return {
      dispatched,
      instance: stored.withSteps(instance.withEntry(dispatched).steps),
    };
  }

  /**
   * The compensation a forward step records at dispatch, from the state before it runs; not ready when the step has no
   * compensation or its input cannot be built yet, as when it needs what the step returns.
   */
  private compensationAtDispatch(
    instance: SagaInstance,
    step: SagaStep<unknown> | null,
    input: unknown,
  ): CompensationRecord {
    if (step === null) {
      return SagaManager.NO_COMPENSATION;
    }
    const built =
      step.compensationCallId === null
        ? null
        : this.buildJson(() =>
            step.compensationInput(SagaInstance.clone(instance.state), input),
          );
    return {
      forwardOnly: step.forwardOnly,
      compensationCallId: step.compensationCallId,
      compensationInput: built?.ok === true ? built.value : undefined,
      compensationReady: built?.ok === true,
    };
  }

  /**
   * Renews the lease past the step `Deadline` and calls the RPC within it. An expired deadline is `uncertain`: the RPC
   * may have applied even though its response is no longer awaited. A thrown error is classified with
   * `outcomes.fromError`, and a result that is not an `RpcOutcome` is a protocol violation.
   */
  private async invoke(
    token: string,
    instance: SagaInstance,
    dispatched: StepLogEntry,
    traceparent: string | undefined,
  ): Promise<RpcOutcome<unknown>> {
    const { settings, clock, store, invoker, outcomes } = this.deps;
    const deadline = Deadline.after(settings.maxStepDurationMs, clock);
    const renewed = await store.renewLease(
      instance.id,
      token,
      new Date(deadline.atMs + settings.leaseMs - settings.maxStepDurationMs),
    );
    if (!renewed) {
      throw new SagaError(
        SagaErrorCode.LeaseLost,
        `Lease on saga ${instance.id} was lost`,
      );
    }
    const context: SagaRpcContext = {
      ...instance.context,
      ...(traceparent !== undefined && { traceparent }),
    };
    try {
      const result = await deadline.race((signal) =>
        invoker.invoke(
          dispatched.callId,
          dispatched.input,
          dispatched.idempotencyKey,
          { signal, deadline, context },
        ),
      );
      const kind =
        typeof result === 'object' && result !== null
          ? (result as { kind?: unknown }).kind
          : undefined;
      return SagaManager.OUTCOME_KINDS.has(kind)
        ? (result as RpcOutcome<unknown>)
        : RpcOutcome.protocolViolation(SagaManager.INVALID_INVOKER_RESULT);
    } catch (error) {
      if (error instanceof DeadlineExceededError) {
        return RpcOutcome.uncertain(
          `timed out after ${settings.maxStepDurationMs} ms`,
        );
      }
      return outcomes.fromError(error);
    }
  }

  /** A success with its output copied as JSON; an output that does not survive JSON is a protocol violation. */
  private static withJsonOutput(
    outcome: RpcOutcome<unknown>,
  ): RpcOutcome<unknown> {
    if (outcome.kind !== RpcOutcomeKind.Success) {
      return outcome;
    }
    try {
      return RpcOutcome.success(SagaInstance.clone(outcome.value));
    } catch (error) {
      return RpcOutcome.protocolViolation(SagaInstance.errorDetail(error));
    }
  }

  /** Guarded write of a transition and its journal entry; a protocol violation is announced once written. */
  private async commit(
    token: string,
    { instance, entry }: StepWrite,
    violation = false,
  ): Promise<SagaInstance> {
    const saved = await this.deps.store.commitStep({
      instance,
      expectedVersion: instance.version,
      leaseToken: token,
      ...(entry !== undefined && { step: entry }),
    });
    if (violation) {
      this.publish(SagaEventKind.ProtocolViolation, saved);
    }
    return saved;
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

  private logFailure(
    message: string,
    instance: SagaInstance,
    error: unknown,
  ): void {
    this.deps.logger?.error(message, {
      sagaId: instance.id,
      sagaType: instance.type,
      stepIndex: instance.currentStep,
      error,
    });
  }

  private newToken(): string {
    return `${this.deps.settings.owner}:${this.deps.ids.next().toString()}`;
  }

  private leaseUntil(now: Date): Date {
    return new Date(now.getTime() + this.deps.settings.leaseMs);
  }

  /** Takes the lease with a new token; `NotFound` if the saga does not exist and `LeaseNotAcquired` if another run holds it. */
  private async acquire(sagaId: string): Promise<string> {
    const { store, clock } = this.deps;
    const token = this.newToken();
    const now = clock.now();
    if (await store.tryAcquireLease(sagaId, token, this.leaseUntil(now), now)) {
      return token;
    }
    if ((await store.get(sagaId)) === null) {
      throw new SagaError(SagaErrorCode.NotFound, `Saga ${sagaId} not found`);
    }
    throw new SagaError(
      SagaErrorCode.LeaseNotAcquired,
      `Saga ${sagaId} is leased by another run`,
    );
  }

  /**
   * Releases the lease and logs a failure instead of throwing it: after a failed run the original error is what the
   * caller needs, and after a committed run the result is; a lease left behind expires.
   */
  private async release(sagaId: string, token: string): Promise<void> {
    try {
      await this.deps.store.releaseLease(sagaId, token);
    } catch (error) {
      this.deps.logger?.warn('saga lease release failed', { sagaId, error });
    }
  }

  private async load(sagaId: string): Promise<SagaInstance> {
    const instance = await this.deps.store.get(sagaId);
    if (instance === null) {
      throw new SagaError(SagaErrorCode.NotFound, `Saga ${sagaId} not found`);
    }
    return instance.withSteps(await this.deps.store.steps(sagaId));
  }

  /** Announces the event of the status `after` reached, when it differs from the one of `before`. */
  private announceChange(before: SagaInstance, after: SagaInstance): void {
    const kind = SagaManager.EVENTS.get(after.status);
    if (kind !== undefined && after.status !== before.status) {
      this.publish(kind, after);
    }
  }

  /** Announces an event to every listener; a saga that stops for a person also counts the alarm metric. */
  private publish(kind: SagaEventKind, instance: SagaInstance): void {
    if (SagaManager.STOPPED.has(kind)) {
      this.deps.alarms?.count(AlarmMetric.SagasAwaitingIntervention);
    }
    const event: SagaEvent = {
      kind,
      sagaId: instance.id,
      type: instance.type,
      lastErrorCode: instance.lastErrorCode,
    };
    const report = (error: unknown): void => {
      this.deps.logger?.warn('saga event listener failed', {
        sagaId: instance.id,
        kind,
        error,
      });
    };
    for (const listener of [...this.listeners]) {
      try {
        void Promise.resolve(listener(event)).catch(report);
      } catch (error) {
        report(error);
      }
    }
  }

  /** Runs `fn` with the saga's tenant, and its actor, in the request context; without either it runs as it is. */
  private inTenantOf<T>(
    context: SagaRpcContext,
    fn: () => Promise<T>,
  ): Promise<T> {
    const { tenants } = this.deps;
    if (tenants === undefined || context.tenantId === undefined) {
      return fn();
    }
    return tenants.run(
      {
        tenantId: context.tenantId,
        ...(context.actorId === undefined ? {} : { actorId: context.actorId }),
      },
      fn,
    );
  }

  /** Whatever the start does not provide comes from the current request and the active span. */
  private contextOf(start: SagaStart<unknown>): SagaRpcContext {
    const request = this.deps.requestContext?.current();
    const tenantId = start.tenantId ?? request?.tenantId;
    const actorId = start.requestedBy ?? request?.actorId;
    const traceparent =
      start.traceparent ?? this.deps.restorer.current() ?? null;
    return {
      ...(tenantId !== undefined && { tenantId }),
      ...(actorId !== undefined && { actorId }),
      ...(traceparent !== null && { traceparent }),
    };
  }
}
