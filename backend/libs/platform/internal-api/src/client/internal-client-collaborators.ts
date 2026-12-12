import type { Clock } from '@platform/kernel';
import type {
  RequestContextStore,
  TraceContextRestorer,
} from '@platform/observability';
import type { ResilienceRegistry } from '@platform/resilience';
import type { ContractRegistry } from '../contract/contract-registry.ts';
import type { RpcResolver } from '../contract/rpc-resolver.ts';
import type { PayloadLimit } from '../contract/payload-limit.ts';
import type { Transport } from '../transport/transport.ts';
import type { RpcErrorTranslator } from './rpc-error-translator.ts';
import type { ClientOutcomeChecker } from './client-outcome-checker.ts';
import type { RpcPolicyResolver } from './rpc-policy-resolver.ts';

/** Collaborators of the `InternalClient`. */
export interface InternalClientCollaborators {
  readonly transport: Transport;
  readonly resilience: ResilienceRegistry;
  readonly resolver: RpcResolver;
  readonly policies: RpcPolicyResolver;
  readonly translator: RpcErrorTranslator;
  readonly checker: ClientOutcomeChecker;
  readonly restorer: TraceContextRestorer;
  /** Ambient request, whose tenant is stamped on an RPC that names none. */
  readonly context: RequestContextStore;
  readonly clock: Clock;
  readonly payload: PayloadLimit;
  /**
   * Catalog of the RPCs this client can call. If given, the
   * call must be registered; `callById` requires it.
   */
  readonly registry?: ContractRegistry;
}
