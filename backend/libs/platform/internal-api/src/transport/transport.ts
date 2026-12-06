import type { CallOutcome } from '@platform/primitives';
import type { CallMeta } from './call-meta.ts';

/**
 * Port that carries a call to the server. The input is transmitted
 * unchanged. A transport makes a single attempt: retries belong to the
 * `InternalClient`, which runs them with the `ResilienceRegistry`.
 */
export abstract class Transport {
  /**
   * Sends a call to the owner of the call.
   * @param callId Call id.
   * @param input Call input.
   * @param meta Call metadata.
   * @returns The outcome.
   */
  abstract invoke(
    callId: string,
    input: unknown,
    meta: CallMeta,
  ): Promise<CallOutcome<unknown>>;
}
