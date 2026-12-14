import { FixedClock, FixedRandomSource } from '@platform/kernel/test-utils';
import { ResilienceRegistryFactory } from '@platform/resilience';

import { ClaimKeeper } from '../../server/claim-keeper.ts';
import { CompensationTombstones } from '../../server/compensation-tombstones.ts';
import type { RpcDefinition } from '@contracts/platform';
import type { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import {
  Redactor,
  RequestContextStore,
  TenantContext,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import { RpcOutcomeFactory, FailureClassifier } from '@platform/primitives';
import { RpcErrorTranslator } from '../../client/rpc-error-translator.ts';
import { ClientOutcomeChecker } from '../../client/client-outcome-checker.ts';
import { ExternalApiPolicy } from '../../client/external-api-policy.ts';
import { InternalClient } from '../../client/internal-client.ts';
import { RpcPolicyResolver } from '../../client/rpc-policy-resolver.ts';
import { ContractRegistry } from '../../contract/contract-registry.ts';
import { JsonSafetyChecker } from '../../contract/json-safety-checker.ts';
import { RpcResolver } from '../../contract/rpc-resolver.ts';
import { PayloadLimit } from '../../contract/payload-limit.ts';
import { HandlerOutcomeChecker } from '../../server/handler-outcome-checker.ts';
import { IdempotencyGate } from '../../server/idempotency-gate.ts';
import { InternalRouter } from '../../server/internal-router.ts';
import { RpcDispatcher } from '../../server/rpc-dispatcher.ts';
import { UnitOfWorkRunner } from '../../server/unit-of-work-runner.ts';
import { InProcessTransport } from '../../transport/in-process-transport.ts';
import { InMemoryProcessedRpcStore } from './in-memory-processed-rpc-store.ts';

/** What `InProcessInternalApi` needs: the clock and the ids drive the deadlines and the claims. */
export interface InProcessInternalApiOptions {
  readonly clock: Clock;
  readonly ids: IdGenerator;
  /** Calls of the client catalog; each one needs a handler in `router`. */
  readonly calls: readonly RpcDefinition[];
  /** Without it, the router stores the results outside a unit of work. */
  readonly transactions?: TransactionManager;
}

/**
 * Full internal API in a single process, without NestJS: client, in-process
 * transport and router with their real collaborators on top of
 * `InMemoryProcessedRpcStore`. It serves the libraries that consume the
 * `InternalClient` and want to test it end to end.
 */
export class InProcessInternalApi {
  readonly store: InMemoryProcessedRpcStore;
  readonly registry: ContractRegistry;
  readonly router: InternalRouter;
  readonly transport: InProcessTransport;
  readonly resilience = new ResilienceRegistryFactory().create(
    {},
    {
      clock: new FixedClock(),
      random: new FixedRandomSource(),
      classifier: new FailureClassifier(),
    },
  );
  readonly client: InternalClient;
  readonly context = new RequestContextStore(new Tracing(new Redactor()));

  constructor(options: InProcessInternalApiOptions) {
    const outcomes = new RpcOutcomeFactory(new FailureClassifier());
    const payload = new PayloadLimit();
    const resolver = new RpcResolver();
    const tracing = new Tracing(new Redactor());
    const restorer = new TraceContextRestorer(tracing);
    this.store = new InMemoryProcessedRpcStore(options.clock, options.ids);
    this.registry = new ContractRegistry({
      resolver,
      jsonSafety: new JsonSafetyChecker(),
    });
    this.registry.register(...options.calls);
    this.registry.assertValid();
    const gate = new IdempotencyGate(this.store, outcomes);
    const runner = new UnitOfWorkRunner(
      gate,
      new HandlerOutcomeChecker(payload),
      outcomes,
      options.transactions,
    );
    this.router = new InternalRouter(
      resolver,
      new RpcDispatcher(
        payload,
        gate,
        runner,
        options.clock,
        outcomes,
        new ClaimKeeper(this.store, options.clock),
        new CompensationTombstones(this.store),
        new TenantContext(this.context),
      ),
      tracing,
      restorer,
    );
    this.transport = new InProcessTransport(this.router);
    this.resilience.register(ExternalApiPolicy.NAME, ExternalApiPolicy.CONFIG);
    this.client = new InternalClient({
      transport: this.transport,
      resilience: this.resilience,
      resolver,
      policies: new RpcPolicyResolver(this.resilience),
      translator: new RpcErrorTranslator(outcomes),
      checker: new ClientOutcomeChecker(payload),
      restorer,
      context: this.context,
      clock: options.clock,
      payload,
      registry: this.registry,
    });
  }
}
