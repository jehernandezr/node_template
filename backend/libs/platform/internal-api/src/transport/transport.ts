import type { RpcOutcome } from '@platform/primitives';
import type { RpcMeta } from './rpc-meta.ts';

/**
 * Port that carries an RPC to the server. The input is transmitted
 * unchanged. A transport makes a single attempt: retries belong to the
 * `InternalClient`, which runs them with the `ResilienceRegistry`.
 */
export abstract class Transport {
  /**
   * Sends an RPC to the owner of the RPC.
   * @param callId RPC id.
   * @param input Call input.
   * @param meta Call metadata.
   * @returns The outcome.
   */
  abstract invoke(
    callId: string,
    input: unknown,
    meta: RpcMeta,
  ): Promise<RpcOutcome<unknown>>;
}
