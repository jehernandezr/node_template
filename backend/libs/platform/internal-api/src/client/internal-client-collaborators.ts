import type { Clock } from '@platform/kernel';
import type {
  RequestContextStore,
  TraceContextRestorer,
} from '@platform/observability';
import type { ResilienceRegistry } from '@platform/resilience';
import type { ContractRegistry } from '../contract/contract-registry.ts';
import type { CallResolver } from '../contract/call-resolver.ts';
import type { PayloadLimit } from '../contract/payload-limit.ts';
import type { Transport } from '../transport/transport.ts';
import type { CallErrorTranslator } from './call-error-translator.ts';
import type { ClientOutcomeChecker } from './client-outcome-checker.ts';
import type { CallPolicyResolver } from './call-policy-resolver.ts';

/** Collaborators of the `InternalClient`. */
export interface InternalClientCollaborators {
  readonly transport: Transport;
  readonly resilience: ResilienceRegistry;
  readonly resolver: CallResolver;
  readonly policies: CallPolicyResolver;
  readonly translator: CallErrorTranslator;
  readonly checker: ClientOutcomeChecker;
  readonly restorer: TraceContextRestorer;
  /** Ambient request, whose tenant is stamped on a call that names none. */
  readonly context: RequestContextStore;
  readonly clock: Clock;
  readonly payload: PayloadLimit;
  /**
   * Catalog of the calls this client can call. If given, the
   * call must be registered; `callById` requires it.
   */
  readonly registry?: ContractRegistry;
}
