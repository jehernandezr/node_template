import type { CallDefinition } from '@contracts/platform';
import type { HandlerInputOf, CallOutputOf } from '../contract/call-io.type.ts';
import type { CallMeta } from '../transport/call-meta.ts';
import type { HandlerResult } from './handler-result.ts';

/**
 * Handler of a call. It returns a `HandlerResult` or throws: a thrown
 * error is classified with `FailureClassifier` (a `DomainError` is a business
 * error, a database outage is transient and an unknown one is a
 * protocol violation).
 */
export abstract class CallHandler<S extends CallDefinition = CallDefinition> {
  /**
   * Applies the call to its validated input; the router has already checked the caller and the idempotency key.
   * @param input Validated input.
   * @param context Call metadata with its signal.
   * @returns The result.
   */
  abstract handle(
    input: HandlerInputOf<S>,
    context: CallMeta,
  ): Promise<HandlerResult<CallOutputOf<S>>>;
}
