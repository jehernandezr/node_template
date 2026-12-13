import type { ContractRegistry } from '@platform/internal-api';
import type { TransactionManager } from '@platform/kernel';
import {
  FixedClock,
  FixedRandomSource,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  Redactor,
  TenantContext,
  TraceContextRestorer,
  Tracing,
  type AlarmMetricsPort,
  type LoggerPort,
  type RequestContextStore,
} from '@platform/observability';
import { RpcOutcomeFactory, FailureClassifier } from '@platform/primitives';
import { RpcResolver } from '@platform/internal-api';
import type { Saga } from '../../application/saga.ts';
import { SagaManager } from '../../application/saga-manager.ts';
import { SagaSettings } from '../../application/saga-settings.ts';
import type { SagaSettingsInput } from '../../application/saga-settings.ts';
import type { RpcInvoker } from '../../application/rpc-invoker.ts';
import type { SagaStore } from '../../application/saga-store.ts';
import { InMemorySagaStore } from './stores/in-memory-saga-store.ts';

export interface SagaEngineKitOptions {
  readonly invoker: RpcInvoker;
  readonly definitions: readonly Saga[];
  /** Defaults to a new `InMemorySagaStore`. */
  readonly store?: SagaStore;
  /** Defaults to the invoker's catalog. */
  readonly contracts?: ContractRegistry;
  /** Defaults to a `FixedClock` at 2026-01-01. The tests advance it to expire leases and deadlines. */
  readonly clock?: FixedClock;
  /** Identity of the run. Defaults to `node-a`. */
  readonly owner?: string;
  /** Overrides the `SagaSettings` defaults. */
  readonly settings?: Partial<SagaSettingsInput>;
  readonly logger?: LoggerPort;
  /** The current request, from which the engine takes tenant and actor on start. */
  readonly requestContext?: RequestContextStore;
  /** The transactions of the use case that starts sagas. */
  readonly transactions?: TransactionManager;
  readonly alarms?: AlarmMetricsPort;
}

/**
 * Builds a complete `SagaManager` without NestJS, with the same collaborators as `SagasModule`, and registers the given
 * sagas. `managerFor(owner)` gives another manager over the same store and clock: another process of the same service.
 */
export class SagaEngineKit {
  readonly store: SagaStore;
  readonly clock: FixedClock;
  readonly settings: SagaSettings;
  readonly sagas: SagaManager;
  private readonly ids = new SequentialIdGenerator();

  constructor(private readonly options: SagaEngineKitOptions) {
    this.store = options.store ?? new InMemorySagaStore();
    this.clock =
      options.clock ?? new FixedClock(new Date('2026-01-01T00:00:00.000Z'));
    this.settings = this.settingsFor(options.owner ?? 'node-a');
    this.sagas = this.build(this.settings);
  }

  /**
   * Another manager over the same store and clock, as a second node with its own owner would run.
   * @param owner Owner of the node.
   * @returns The manager.
   */
  managerFor(owner: string): SagaManager {
    return this.build(this.settingsFor(owner));
  }

  /**
   * A manager over the same store and clock that registers no saga, as the sagas service runs: it can only `recover`.
   * @returns The manager.
   */
  sagasService(): SagaManager {
    return this.build(this.settingsFor('sagas'), []);
  }

  private settingsFor(owner: string): SagaSettings {
    return new SagaSettings(
      { owner, ...this.options.settings },
      new FixedRandomSource([0.5]),
    );
  }

  private build(
    settings: SagaSettings,
    definitions: readonly Saga[] = this.options.definitions,
  ): SagaManager {
    const tracing = new Tracing(new Redactor());
    const { logger, requestContext, transactions, alarms } = this.options;
    const contracts = this.options.contracts ?? this.options.invoker.contracts;
    const manager = new SagaManager({
      store: this.store,
      invoker: this.options.invoker,
      settings,
      clock: this.clock,
      ids: this.ids,
      tracing,
      restorer: new TraceContextRestorer(tracing),
      resolver: new RpcResolver(),
      outcomes: new RpcOutcomeFactory(new FailureClassifier()),
      ...(contracts === null ? {} : { contracts }),
      ...(logger === undefined ? {} : { logger }),
      ...(requestContext === undefined
        ? {}
        : { requestContext, tenants: new TenantContext(requestContext) }),
      ...(transactions === undefined ? {} : { transactions }),
      ...(alarms === undefined ? {} : { alarms }),
    });
    manager.register(...definitions);
    return manager;
  }
}
