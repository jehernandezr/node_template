import type { RpcDefinition } from '@contracts/platform';
import type { HandlerInputOf, RpcOutputOf } from '../contract/rpc-io.type.ts';
import type { RpcMeta } from '../transport/rpc-meta.ts';
import type { HandlerResult } from './handler-result.ts';

/**
 * Handler of an RPC. It returns a `HandlerResult` or throws: a thrown
 * error is classified with `FailureClassifier` (a `DomainError` is a business
 * error, a database outage is transient and an unknown one is a
 * protocol violation).
 */
export abstract class RpcHandler<S extends RpcDefinition = RpcDefinition> {
  /**
   * Applies the RPC to its validated input; the router has already checked the caller and the idempotency key.
   * @param input Validated input.
   * @param context Call metadata with its signal.
   * @returns The result.
   */
  abstract handle(
    input: HandlerInputOf<S>,
    context: RpcMeta,
  ): Promise<HandlerResult<RpcOutputOf<S>>>;
}
