import { ResilienceRegistryFactory } from '@platform/resilience';
import { SystemClock, SystemRandomSource } from '@platform/kernel';
import { ClaimKeeper } from '../../server/claim-keeper.js';
import { CompensationTombstones } from '../../server/compensation-tombstones.js';
import type { OperationDefinition } from '@contracts/platform';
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
import { OperationPolicyResolver } from '../../client/operation-policy-resolver.js';
import { ContractRegistry } from '../../contract/contract-registry.js';
import { JsonSafetyChecker } from '../../contract/json-safety-checker.js';
import { OperationResolver } from '../../contract/operation-resolver.js';
import { PayloadLimit } from '../../contract/payload-limit.js';
import { HandlerOutcomeChecker } from '../../server/handler-outcome-checker.js';
import { IdempotencyGate } from '../../server/idempotency-gate.js';
import { InternalRouter } from '../../server/internal-router.js';
import { OperationDispatcher } from '../../server/operation-dispatcher.js';
import { UnitOfWorkRunner } from '../../server/unit-of-work-runner.js';
import { InProcessTransport } from '../../transport/in-process-transport.js';
import { InMemoryProcessedOperationStore } from './in-memory-processed-operation-store.js';

/** What `InProcessInternalApi` needs: the clock and the ids drive the deadlines and the claims. */
export interface InProcessInternalApiOptions {
  readonly clock: Clock;
  readonly ids: IdGenerator;
  /** Operations of the client catalog; each one needs a handler in `router`. */
  readonly operations: readonly OperationDefinition[];
  /** Without it, the router stores the results outside a unit of work. */
  readonly transactions?: TransactionManager;
}

/**
 * Full internal API in a single process, without NestJS: client, in-process
 * transport and router with their real collaborators on top of
 * `InMemoryProcessedOperationStore`. It serves the libraries that consume the
 * `InternalClient` and want to test it end to end.
 */
export class InProcessInternalApi {
  readonly store: InMemoryProcessedOperationStore;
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
    const resolver = new OperationResolver();
    const tracing = new Tracing(new Redactor());
    const restorer = new TraceContextRestorer(tracing);
    this.store = new InMemoryProcessedOperationStore(
      options.clock,
      options.ids,
    );
    this.registry = new ContractRegistry({
      resolver,
      jsonSafety: new JsonSafetyChecker(),
    });
    this.registry.register(...options.operations);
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
      new OperationDispatcher(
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
      policies: new OperationPolicyResolver(this.resilience),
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
