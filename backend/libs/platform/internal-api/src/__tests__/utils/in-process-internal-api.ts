import { ResilienceRegistryFactory } from '@platform/resilience';
import { SystemClock, SystemRandomSource } from '@platform/kernel';
import { ClaimKeeper } from '../../server/claim-keeper.js';
import { CompensationTombstones } from '../../server/compensation-tombstones.js';
import type { CallDefinition } from '@contracts/platform';
import type { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import {
  Redactor,
  RequestContextStore,
  TenantContext,
  TraceContextRestorer,
  Tracing,
} from '@platform/observability';
import { CallOutcomeFactory, FailureClassifier } from '@platform/primitives';
import { CallErrorTranslator } from '../../client/call-error-translator.js';
import { ClientOutcomeChecker } from '../../client/client-outcome-checker.js';
import { ExternalApiPolicy } from '../../client/external-api-policy.js';
import { InternalClient } from '../../client/internal-client.js';
import { CallPolicyResolver } from '../../client/call-policy-resolver.js';
import { ContractRegistry } from '../../contract/contract-registry.js';
import { JsonSafetyChecker } from '../../contract/json-safety-checker.js';
import { CallResolver } from '../../contract/call-resolver.js';
import { PayloadLimit } from '../../contract/payload-limit.js';
import { HandlerOutcomeChecker } from '../../server/handler-outcome-checker.js';
import { IdempotencyGate } from '../../server/idempotency-gate.js';
import { InternalRouter } from '../../server/internal-router.js';
import { CallDispatcher } from '../../server/call-dispatcher.js';
import { UnitOfWorkRunner } from '../../server/unit-of-work-runner.js';
import { InProcessTransport } from '../../transport/in-process-transport.js';
import { InMemoryProcessedCallStore } from './in-memory-processed-call-store.js';

/** What `InProcessInternalApi` needs: the clock and the ids drive the deadlines and the claims. */
export interface InProcessInternalApiOptions {
  readonly clock: Clock;
  readonly ids: IdGenerator;
  /** Calls of the client catalog; each one needs a handler in `router`. */
  readonly calls: readonly CallDefinition[];
  /** Without it, the router stores the results outside a unit of work. */
  readonly transactions?: TransactionManager;
}

/**
 * Full internal API in a single process, without NestJS: client, in-process
 * transport and router with their real collaborators on top of
 * `InMemoryProcessedCallStore`. It serves the libraries that consume the
 * `InternalClient` and want to test it end to end.
 */
export class InProcessInternalApi {
  readonly store: InMemoryProcessedCallStore;
  readonly registry: ContractRegistry;
  readonly router: InternalRouter;
  readonly transport: InProcessTransport;
  readonly resilience = new ResilienceRegistryFactory().create(
    {},
    {
      clock: new SystemClock(),
      random: new SystemRandomSource(),
      classifier: new FailureClassifier(),
    },
  );
  readonly client: InternalClient;
  readonly context = new RequestContextStore(new Tracing(new Redactor()));

  constructor(options: InProcessInternalApiOptions) {
    const outcomes = new CallOutcomeFactory(new FailureClassifier());
    const payload = new PayloadLimit();
    const resolver = new CallResolver();
    const tracing = new Tracing(new Redactor());
    const restorer = new TraceContextRestorer(tracing);
    this.store = new InMemoryProcessedCallStore(options.clock, options.ids);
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
      new CallDispatcher(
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
      policies: new CallPolicyResolver(this.resilience),
      translator: new CallErrorTranslator(outcomes),
      checker: new ClientOutcomeChecker(payload),
      restorer,
      context: this.context,
      clock: options.clock,
      payload,
      registry: this.registry,
    });
  }
}
