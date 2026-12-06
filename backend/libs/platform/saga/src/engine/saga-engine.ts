import type { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import type {
  RequestContextStore,
  TenantContext,
  TraceContextRestorer,
} from '@platform/observability';
import type { SagaRegistry } from '../definition/saga-registry.ts';
import { SagaError } from '../errors/saga-error.ts';
import { SagaErrorCode } from '../errors/saga-error-code.enum.ts';
import type { SagaCallContext } from '../model/saga-call-context.ts';
import type { SagaEventListener } from '../model/saga-event.ts';
import { SagaInstance } from '../model/saga-instance.ts';
import { SagaPayload } from '../model/saga-payload.ts';
import { SagaStatus } from '../model/saga-status.enum.ts';
import { StepDirection } from '../model/step-direction.enum.ts';
import { StepLog } from '../model/step-log.ts';
import type { SagaStore } from '../store/saga-store.ts';
import type { CompensationRunner } from './compensation-runner.ts';
import type { LeaseKeeper } from './lease-keeper.ts';
import type { SagaEventPublisher } from './saga-event-publisher.ts';
import { SagaEventKinds } from './saga-event-kinds.ts';
import type { SagaRun } from './saga-run.ts';
import type { StartOptions } from './start-options.ts';
import type { StepExecutor } from './step-executor.ts';

/** Collaborators of `SagaEngine`. */
export interface SagaEngineDeps {
  readonly store: SagaStore;
  readonly registry: SagaRegistry;
  readonly leases: LeaseKeeper;
  readonly executor: StepExecutor;
  readonly compensations: CompensationRunner;
  readonly events: SagaEventPublisher;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly restorer: TraceContextRestorer;
  /** Without it, the calls' context is only what `StartOptions` passes. */
  readonly requestContext?: RequestContextStore;
  /** With it, a saga is created and run with its tenant in the request context, which the store routes by. */
  readonly tenants?: TenantContext;
  /** With it, a saga started inside an open transaction runs after the commit. */
  readonly transactions?: TransactionManager;
}

/**
 * Engine facade: starts and resumes sagas. Each attempt persists its
 * intent before calling the call and its result together with the next
 * state; every write is guarded by the lease token and the version.
 * The work of each step belongs to `StepExecutor` and `CompensationRunner`.
 */
export class SagaEngine {
  constructor(private readonly deps: SagaEngineDeps) {}

  /**
   * Subscribes an event listener. Returns the function that removes it.
   * @param listener Event listener.
   * @returns The unsubscribe function.
   */
  onEvent(listener: SagaEventListener): () => void {
    return this.deps.events.subscribe(listener);
  }

  /**
   * Creates an instance and runs it until it pauses or finishes. The lease already
   * belongs to this run. With an existing `idempotencyKey` it returns that instance.
   * Inside an open transaction the instance is created with it and returned in `Running`, and the steps run in an
   * `afterCommit` hook, because a remote call made inside a transaction that is later rolled back would leave effects
   * without a log to compensate them. The transaction manager awaits that hook, so the caller's transaction returns
   * only once the saga pauses or finishes. If the transaction rolls back, the saga does not exist.
   * If the run fails after the commit, the lease expires and `SagaRecoveryJob` resumes it.
   * The instance is written and run with the tenant of its context in the request context, so it lives on that tenant's
   * shard even when another tenant's request starts it.
   * @param type Saga type.
   * @param initialState Initial state.
   * @param options Idempotency key, context and deadline.
   * @returns The instance.
   * @throws SagaError `UnknownDefinition`, `InvalidState` (non-JSON state), `IdempotencyKeyConflict`.
   */
  async start(
    type: string,
    initialState: unknown,
    options: StartOptions = {},
  ): Promise<SagaInstance> {
    this.deps.registry.get(type);
    SagaPayload.assertSerializable(initialState);
    const context = this.contextOf(options);
    SagaPayload.assertSerializable(context);
    return this.inTenantOf(context, () =>
      this.create(type, initialState, options, context),
    );
  }

  /**
   * Continues a saga from its log. @throws SagaError `NotFound`, `LeaseNotAcquired`, `LeaseLost`.
   * @param sagaId Saga to resume.
   * @returns The instance after the run.
   */
  async resume(sagaId: string): Promise<SagaInstance> {
    const run = this.deps.leases.newRun(sagaId);
    await this.deps.leases.acquire(run);
    return this.execute(run);
  }

  private async create(
    type: string,
    initialState: unknown,
    options: StartOptions,
    context: SagaCallContext,
  ): Promise<SagaInstance> {
    const { store, leases, clock, ids } = this.deps;
    const digest = SagaPayload.digest(initialState);
    const key = options.idempotencyKey ?? null;
    if (key !== null) {
      const existing = await store.findByIdempotencyKey(key);
      if (existing !== null) {
        return existing.reusableFor(type, digest);
      }
    }
    const now = clock.now();
    const run = leases.newRun(options.sagaId ?? ids.next().toString());
    const lifetimeMs = Math.min(
      this.deps.registry.get(type).maxLifetimeMs,
      options.deadlineMs ?? Number.POSITIVE_INFINITY,
    );
    const instance = SagaInstance.start({
      id: run.sagaId,
      type,
      idempotencyKey: key,
      state: SagaPayload.clone(initialState),
      inputDigest: digest,
      context,
      leaseToken: run.token,
      leaseUntil: leases.leaseUntil(now),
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
        await this.inTenantOf(context, () => this.execute(run));
      });
      return instance;
    }
    return this.execute(run);
  }

  /** Runs `fn` with the saga's tenant, and its actor, in the request context; without either it runs as it is. */
  private inTenantOf<T>(
    context: SagaCallContext,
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

  /**
   * Only a state change made by this run is announced; a resume with no effect is silent. The lease is released
   * quietly: the run is already committed, and a lease that stays expires.
   */
  private async execute(run: SagaRun): Promise<SagaInstance> {
    const before = await this.load(run.sagaId);
    try {
      await this.drive(run);
    } catch (error) {
      await this.deps.leases.releaseQuietly(run);
      throw error;
    }
    await this.deps.leases.releaseQuietly(run);
    const final = await this.load(run.sagaId);
    const kind = SagaEventKinds.of(final.status);
    if (kind !== undefined && final.status !== before.status) {
      this.deps.events.publish(kind, final);
    }
    return final;
  }

  /**
   * A `Suspended` instance is retried only by the first attempt; the following ones stop at the next pause so the caller decides when to come back.
   */
  private async drive(run: SagaRun): Promise<void> {
    const { store, registry, executor, compensations } = this.deps;
    let instance = await this.load(run.sagaId);
    const compiled = registry.get(instance.type);
    let firstAttempt = true;
    while (
      !instance.isFinished() &&
      (instance.status !== SagaStatus.Suspended || firstAttempt)
    ) {
      const steps = StepLog.of(await store.steps(instance.id));
      instance =
        instance.direction === StepDirection.Forward
          ? await executor.run(run, instance, compiled, steps)
          : await compensations.run(run, instance, compiled, steps);
      firstAttempt = false;
    }
  }

  /** Whatever `StartOptions` does not provide comes from the current request and the active span: the saga continues on behalf of whoever started it. */
  private contextOf(options: StartOptions): SagaCallContext {
    const request = this.deps.requestContext?.current();
    const tenantId = options.context?.tenantId ?? request?.tenantId;
    const actorId = options.context?.actorId ?? request?.actorId;
    const traceparent =
      options.context?.traceparent ?? this.deps.restorer.current();
    return {
      ...(tenantId !== undefined && { tenantId }),
      ...(actorId !== undefined && { actorId }),
      ...(traceparent !== undefined && { traceparent }),
    };
  }

  private async load(sagaId: string): Promise<SagaInstance> {
    const instance = await this.deps.store.get(sagaId);
    if (instance === null) {
      throw new SagaError(SagaErrorCode.NotFound, `Saga ${sagaId} not found`);
    }
    return instance;
  }
}
