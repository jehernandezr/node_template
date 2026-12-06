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
import { CallOutcomeFactory, FailureClassifier } from '@platform/primitives';
import type { TransactionManager } from '@platform/kernel';
import type { CallMeta } from '../../../transport/call-meta.ts';
import { CallResolver } from '../../../contract/call-resolver.ts';
import { PayloadLimit } from '../../../contract/payload-limit.ts';
import { HandlerOutcomeChecker } from '../../handler-outcome-checker.ts';
import { IdempotencyGate } from '../../idempotency-gate.ts';
import { InternalRouter } from '../../internal-router.ts';
import { CallDispatcher } from '../../call-dispatcher.ts';
import type { ProcessedCallStore } from '../../processed-call-store.ts';
import { UnitOfWorkRunner } from '../../unit-of-work-runner.ts';
import { RecordingProcessedCallStore } from './recording-processed-call-store.ts';

/** Options of the server harness. */
export interface ServerHarnessOptions {
  readonly clock?: FixedClock;
  readonly transactions?: Pick<TransactionManager, 'runInTransaction'>;
  readonly leaseMarginMs?: number;
  readonly minLeaseMs?: number;
  readonly maxPayloadBytes?: number;
  readonly store?: ProcessedCallStore;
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
  readonly store: ProcessedCallStore;
  readonly outcomes = new CallOutcomeFactory(new FailureClassifier());
  readonly payload: PayloadLimit;
  readonly gate: IdempotencyGate;
  readonly checker: HandlerOutcomeChecker;
  readonly runner: UnitOfWorkRunner;
  readonly resolver = new CallResolver();
  readonly tracing: Tracing;
  readonly restorer: TraceContextRestorer;
  readonly dispatcher: CallDispatcher;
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
      new RecordingProcessedCallStore(this.clock, new SequentialIdGenerator());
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
    this.dispatcher = new CallDispatcher(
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
   * returns, a call has already claimed its key or reached its handler.
   */
  async settle(): Promise<void> {
    await new Promise<void>((resolve) => setImmediate(resolve));
  }

  /** Returns call metadata with a one-second deadline from the harness clock. */
  meta(idempotencyKey: string, overrides: Partial<CallMeta> = {}): CallMeta {
    return {
      idempotencyKey,
      deadline: this.clock.now().getTime() + 1000,
      ...overrides,
    };
  }
}
