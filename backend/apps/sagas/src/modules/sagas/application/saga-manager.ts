import type { TransactionManager } from '@platform/kernel';
import type { RpcResolver, ContractRegistry } from '@platform/internal-api';
import {
  AlarmMetric,
  type AlarmMetricsPort,
  type LoggerPort,
  type RequestContextStore,
  type TenantContext,
} from '@platform/observability';
import type { Saga, SagaClass } from './saga.ts';
import {
  SagaEventKind,
  SagaIssueCode,
  SagaStatus,
} from '../domain/saga.enum.ts';
import { SagaError, SagaErrorCode } from './saga-error.ts';
import {
  SagaInstance,
  type SagaRpcContext,
  type SagaEvent,
  type SagaEventListener,
} from './saga-instance.ts';
import {
  type SagaRun,
  SagaStepRunner,
  type SagaStepRunnerDeps,
} from './saga-step-runner.ts';
import type { TrackedSagaView } from './saga-store.ts';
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

/** Collaborators of `SagaManager`: those of its `SagaStepRunner`, plus what starting and tracking a saga needs. */
export interface SagaManagerDeps extends Omit<SagaStepRunnerDeps, 'publish'> {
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

/**
 * The one entry point to sagas: modules `register` their sagas, a use case `start`s one by its class and the saga
 * runs until it finishes or pauses; `SagaRecoveryJob` `resume`s the paused ones. A requester follows their saga with
 * `view`. Listeners hear when a saga completes, is undone, suspends or stops for a person.
 *
 * ```ts
 * await this.sagas.start(TenantOnboardingSaga, { sagaId, tenantId, requestedBy: owner.userId, state });
 * ```
 */
export class SagaManager {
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

  private readonly runner: SagaStepRunner;

  constructor(private readonly deps: SagaManagerDeps) {
    this.runner = new SagaStepRunner({
      ...deps,
      publish: (kind, instance) => this.publish(kind, instance),
    });
  }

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
    const run = this.runner.newRun(sagaId);
    await this.runner.acquire(run);
    return this.execute(run, this.driveWith(run));
  }

  /**
   * Finishes a saga its owner left unfinished from what its log recorded, without its definition: it is undone, or
   * its recorded forward-only step is sent again (`SagaStepRunner.settle`). The sagas service runs it for any type.
   * A saga that is not abandoned for `graceMs`, or that someone else moved before the lease was taken, is left alone.
   * @param sagaId Saga to finish.
   * @param graceMs How long the owner had to pick the saga up again.
   * @returns The instance after the run, or as it was when it is left alone.
   * @throws SagaError `NotFound`, `LeaseNotAcquired`, `LeaseLost`.
   */
  async recover(sagaId: string, graceMs: number): Promise<SagaInstance> {
    const runner = this.runner;
    const seen = await runner.load(sagaId);
    if (!seen.abandoned(this.deps.clock.now(), graceMs)) {
      return seen;
    }
    const run = runner.newRun(sagaId);
    await runner.acquire(run);
    const current = await runner.load(sagaId);
    if (current.version !== seen.version) {
      await runner.releaseQuietly(run);
      return current;
    }
    return this.execute(run, () => runner.settle(run));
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
    const runner = this.runner;
    const run = runner.newRun(sagaId);
    await runner.acquire(run);
    try {
      const current = await runner.load(sagaId);
      const saved = await this.deps.store.commitStep({
        instance: current.intervene(
          intervention,
          reason,
          this.deps.clock.now(),
        ),
        expectedVersion: current.version,
        leaseToken: run.token,
      });
      const kind = SagaManager.EVENTS.get(saved.status);
      if (kind !== undefined && saved.status !== current.status) {
        this.publish(kind, saved);
      }
      return saved;
    } finally {
      await runner.releaseQuietly(run);
    }
  }

  /**
   * Whether a requested saga can still change something: it runs, waits for a retry, compensates or asks for
   * intervention. A saga that never got to start is not in progress.
   * @param sagaId Saga to check.
   * @returns `true` when in progress.
   */
  async isUnsettled(sagaId: string): Promise<boolean> {
    const instance = await this.requested(sagaId);
    return instance !== null && !SagaManager.SETTLED.has(instance[1].status);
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
    return found === null || found[0] !== requestedBy
      ? null
      : SagaManager.viewOf(found[1], found[2]);
  }

  /**
   * Reads the status of a saga, whoever requested it.
   * @param sagaId Saga to read.
   * @returns The view, or `null` if the saga does not exist.
   */
  async find(sagaId: string): Promise<TrackedSagaView | null> {
    const found = await this.requested(sagaId);
    return found === null ? null : SagaManager.viewOf(found[1], found[2]);
  }

  private static viewOf(instance: SagaInstance, type: string): TrackedSagaView {
    return {
      sagaId: instance.id,
      type,
      status: instance.status,
      startedAt: instance.createdAt,
      finishedAt: SagaManager.FINISHED.has(instance.status)
        ? instance.updatedAt
        : null,
    };
  }

  private async requested(
    sagaId: string,
  ): Promise<[string | null, SagaInstance, string] | null> {
    const entry = await this.deps.store.entry(sagaId);
    if (entry === null) {
      return null;
    }
    const instance = await this.deps.store
      .forTenant(entry.tenantId)
      .get(sagaId);
    return instance === null ? null : [entry.requestedBy, instance, entry.type];
  }

  private async create(
    type: string,
    sagaId: string,
    key: string | null,
    start: SagaStart<unknown>,
    context: SagaRpcContext,
  ): Promise<SagaInstance> {
    const { store, clock } = this.deps;
    const runner = this.runner;
    const digest = SagaInstance.digest(start.state);
    if (key !== null) {
      const existing = await store.findByIdempotencyKey(key);
      if (existing !== null) {
        return existing.reusableFor(type, digest);
      }
    }
    const now = clock.now();
    const run = runner.newRun(sagaId);
    const saga = this.get(type);
    const lifetimeMs = Math.min(
      saga.maxLifetimeMs,
      start.deadlineMs ?? Number.POSITIVE_INFINITY,
    );
    const instance = SagaInstance.start({
      id: run.sagaId,
      type,
      idempotencyKey: key,
      state: SagaInstance.clone(start.state),
      stepCount: saga.steps.length,
      inputDigest: digest,
      context,
      leaseToken: run.token,
      leaseUntil: runner.leaseUntil(now),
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
        await this.inTenantOf(context, () =>
          this.execute(run, this.driveWith(run)),
        );
      });
      return instance;
    }
    return this.execute(run, this.driveWith(run));
  }

  /** Drives a run with the registered saga of its type. */
  private driveWith(run: SagaRun): (type: string) => Promise<SagaInstance> {
    return (type) => this.runner.drive(run, this.get(type));
  }

  /**
   * Only a state change made by this run is announced; a resume with no effect is silent. The lease is released
   * quietly: the run is already committed, and a lease that stays expires.
   */
  private async execute(
    run: SagaRun,
    drive: (type: string) => Promise<SagaInstance>,
  ): Promise<SagaInstance> {
    const runner = this.runner;
    const before = await runner.load(run.sagaId);
    try {
      await drive(before.type);
    } catch (error) {
      await runner.releaseQuietly(run);
      throw error;
    }
    await runner.releaseQuietly(run);
    const final = await runner.load(run.sagaId);
    const kind = SagaManager.EVENTS.get(final.status);
    if (kind !== undefined && final.status !== before.status) {
      this.publish(kind, final);
    }
    return final;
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
