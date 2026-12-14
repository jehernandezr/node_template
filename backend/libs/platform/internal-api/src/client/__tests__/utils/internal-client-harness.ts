import { FixedClock, FixedRandomSource } from '@platform/kernel/test-utils';
import { ResilienceRegistryFactory } from '@platform/resilience';
import { type Clock } from '@platform/kernel';
import {
  Redactor,
  RequestContextStore,
  Tracing,
  TraceContextRestorer,
} from '@platform/observability';
import { RpcOutcomeFactory, FailureClassifier } from '@platform/primitives';
import { ContractRegistry } from '../../../contract/contract-registry.ts';
import { PayloadLimit } from '../../../contract/payload-limit.ts';
import { RpcResolver } from '../../../contract/rpc-resolver.ts';
import { RpcErrorTranslator } from '../../rpc-error-translator.ts';
import { ClientOutcomeChecker } from '../../client-outcome-checker.ts';
import { ExternalApiPolicy } from '../../external-api-policy.ts';
import { InternalClient } from '../../internal-client.ts';
import { RpcPolicyResolver } from '../../rpc-policy-resolver.ts';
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
      clock: new FixedClock(),
      random: new FixedRandomSource(),
      classifier: new FailureClassifier(),
    },
  );
  readonly clock: Clock;
  readonly client: InternalClient;
  readonly context = new RequestContextStore(new Tracing(new Redactor()));

  constructor(options: { clock?: Clock; registry?: ContractRegistry } = {}) {
    this.resilience.register(ExternalApiPolicy.NAME, ExternalApiPolicy.CONFIG);
    this.clock = options.clock ?? new FixedClock();
    this.client = new InternalClient({
      transport: this.transport,
      resilience: this.resilience,
      resolver: new RpcResolver(),
      policies: new RpcPolicyResolver(this.resilience),
      translator: new RpcErrorTranslator(
        new RpcOutcomeFactory(new FailureClassifier()),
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
