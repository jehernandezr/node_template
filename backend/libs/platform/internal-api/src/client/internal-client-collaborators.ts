import type { Clock } from '@platform/kernel';
import type {
  RequestContextStore,
  TraceContextRestorer,
} from '@platform/observability';
import type { ResilienceRegistry } from '@platform/resilience';
import type { ContractRegistry } from '../contract/contract-registry.js';
import type { CallResolver } from '../contract/call-resolver.js';
import type { PayloadLimit } from '../contract/payload-limit.js';
import type { Transport } from '../transport/transport.js';
import type { CallErrorTranslator } from './call-error-translator.js';
import type { ClientOutcomeChecker } from './client-outcome-checker.js';
import type { CallPolicyResolver } from './call-policy-resolver.js';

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
