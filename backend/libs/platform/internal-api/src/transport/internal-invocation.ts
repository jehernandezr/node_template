import type { InternalInvocationProtocol } from './internal-invocation-protocol.enum.ts';

/**
 * Event of an internal RPC sent by direct function invocation. It carries what the HTTP transport sends: the RPC id of
 * the path, the input of the body and the `RpcMetaHeaders` of the call. The function answers with an
 * `InternalResponse`.
 */
export interface InternalInvocation {
  readonly protocol: InternalInvocationProtocol;
  readonly callId: string;
  readonly input?: unknown;
  readonly headers: Readonly<Record<string, string>>;
}
