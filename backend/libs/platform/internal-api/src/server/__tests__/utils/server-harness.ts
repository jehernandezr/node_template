import { ClaimKeeper } from '../../claim-keeper.ts';
import { CompensationTombstones } from '../../compensation-tombstones.ts';
import type { ClaimKeeperOptions } from '../../claim-keeper-options.ts';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  Redactor,
  RequestContextStore,
  TenantContext,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import { RpcOutcomeFactory, FailureClassifier } from '@platform/primitives';
import type { TransactionManager } from '@platform/kernel';
import type { RpcMeta } from '../../../transport/rpc-meta.ts';
import { RpcResolver } from '../../../contract/rpc-resolver.ts';
import { PayloadLimit } from '../../../contract/payload-limit.ts';
import { HandlerOutcomeChecker } from '../../handler-outcome-checker.ts';
import { IdempotencyGate } from '../../idempotency-gate.ts';
import { InternalRouter } from '../../internal-router.ts';
import { RpcDispatcher } from '../../rpc-dispatcher.ts';
import type { ProcessedRpcStore } from '../../processed-rpc-store.ts';
import { UnitOfWorkRunner } from '../../unit-of-work-runner.ts';
import { RecordingProcessedRpcStore } from './recording-processed-rpc-store.ts';

/** Options of the server harness. */
export interface ServerHarnessOptions {
  readonly clock?: FixedClock;
  readonly transactions?: Pick<TransactionManager, 'runInTransaction'>;
  readonly leaseMarginMs?: number;
  readonly minLeaseMs?: number;
  readonly maxPayloadBytes?: number;
  readonly store?: ProcessedRpcStore;
  readonly tracing?: Tracing;
  readonly keeper?: ClaimKeeperOptions;
}

/**
 * Full internal API server wired in memory for tests:
 * router, dispatcher, gate, runner and store. The collaborators are
 * public properties because the tests inspect them.
 */
export class ServerHarness {
  static readonly OUT_OF_STOCK = 'STOCK.RESERVE.OUT_OF_STOCK';

  readonly clock: FixedClock;
  readonly store: ProcessedRpcStore;
  readonly outcomes = new RpcOutcomeFactory(new FailureClassifier());
  readonly payload: PayloadLimit;
  readonly gate: IdempotencyGate;
  readonly checker: HandlerOutcomeChecker;
  readonly runner: UnitOfWorkRunner;
  readonly resolver = new RpcResolver();
  readonly tracing: Tracing;
  readonly restorer: TraceContextRestorer;
  readonly dispatcher: RpcDispatcher;
  readonly router: InternalRouter;
  readonly context: RequestContextStore;

  constructor(options: ServerHarnessOptions = {}) {
    this.tracing = options.tracing ?? new Tracing(new Redactor());
    this.restorer = new TraceContextRestorer(this.tracing);
    this.context = new RequestContextStore(this.tracing);
    this.clock =
      options.clock ?? new FixedClock(new Date('2026-01-01T00:00:00.000Z'));
    this.store =
      options.store ??
      new RecordingProcessedRpcStore(this.clock, new SequentialIdGenerator());
    this.payload = new PayloadLimit(options.maxPayloadBytes);
    this.gate = new IdempotencyGate(this.store, this.outcomes, {
      ...(options.leaseMarginMs !== undefined && {
        leaseMarginMs: options.leaseMarginMs,
      }),
      ...(options.minLeaseMs !== undefined && {
        minLeaseMs: options.minLeaseMs,
      }),
    });
    this.checker = new HandlerOutcomeChecker(this.payload);
    this.runner = new UnitOfWorkRunner(
      this.gate,
      this.checker,
      this.outcomes,
      options.transactions,
    );
    this.dispatcher = new RpcDispatcher(
      this.payload,
      this.gate,
      this.runner,
      this.clock,
      this.outcomes,
      new ClaimKeeper(this.store, this.clock, options.keeper ?? {}),
      new CompensationTombstones(this.store),
      new TenantContext(this.context),
    );
    this.router = new InternalRouter(
      this.resolver,
      this.dispatcher,
      this.tracing,
      this.restorer,
    );
  }

  /**
   * Lets pending continuations run (in memory there is no I/O): when it
   * returns, an RPC has already claimed its key or reached its handler.
   */
  async settle(): Promise<void> {
    await new Promise<void>((resolve) => setImmediate(resolve));
  }

  /** Returns call metadata with a one-second deadline from the harness clock. */
  meta(idempotencyKey: string, overrides: Partial<RpcMeta> = {}): RpcMeta {
    return {
      idempotencyKey,
      deadline: this.clock.now().getTime() + 1000,
      ...overrides,
    };
  }
}
