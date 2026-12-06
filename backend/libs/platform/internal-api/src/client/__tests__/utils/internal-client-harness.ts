import { ResilienceRegistryFactory } from '@platform/resilience';
import { SystemClock, type Clock, SystemRandomSource } from '@platform/kernel';
import {
  Redactor,
  RequestContextStore,
  Tracing,
  TraceContextRestorer,
} from '@platform/observability';
import { CallOutcomeFactory, FailureClassifier } from '@platform/primitives';
import { ContractRegistry } from '../../../contract/contract-registry.ts';
import { PayloadLimit } from '../../../contract/payload-limit.ts';
import { CallResolver } from '../../../contract/call-resolver.ts';
import { CallErrorTranslator } from '../../call-error-translator.ts';
import { ClientOutcomeChecker } from '../../client-outcome-checker.ts';
import { ExternalApiPolicy } from '../../external-api-policy.ts';
import { InternalClient } from '../../internal-client.ts';
import { CallPolicyResolver } from '../../call-policy-resolver.ts';
import { ScriptedTransport } from './scripted-transport.ts';

/**
 * Client with its real collaborators and a scripted transport. Each test
 * creates its own so the policy breaker does not carry over between cases.
 */
export class InternalClientHarness {
  readonly transport = new ScriptedTransport();
  readonly resilience = new ResilienceRegistryFactory().create(
    {},
    {
      clock: new SystemClock(),
      random: new SystemRandomSource(),
      classifier: new FailureClassifier(),
    },
  );
  readonly clock: Clock;
  readonly client: InternalClient;
  readonly context = new RequestContextStore(new Tracing(new Redactor()));

  constructor(options: { clock?: Clock; registry?: ContractRegistry } = {}) {
    this.resilience.register(ExternalApiPolicy.NAME, ExternalApiPolicy.CONFIG);
    this.clock = options.clock ?? new SystemClock();
    this.client = new InternalClient({
      transport: this.transport,
      resilience: this.resilience,
      resolver: new CallResolver(),
      policies: new CallPolicyResolver(this.resilience),
      translator: new CallErrorTranslator(
        new CallOutcomeFactory(new FailureClassifier()),
      ),
      checker: new ClientOutcomeChecker(new PayloadLimit()),
      restorer: new TraceContextRestorer(new Tracing(new Redactor())),
      context: this.context,
      clock: this.clock,
      payload: new PayloadLimit(),
      ...(options.registry !== undefined && { registry: options.registry }),
    });
  }
}
