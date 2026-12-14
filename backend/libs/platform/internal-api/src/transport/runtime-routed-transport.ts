import type { RpcOutcome } from '@platform/primitives';
import type { RpcMeta } from './rpc-meta.ts';
import type { ServiceFunctionNames } from './service-function-names.ts';
import { Transport } from './transport.ts';

/**
 * Sends each RPC the way its owning service runs: by direct invocation when the service runs on functions and has a
 * function name, and through its server otherwise. The caller does not know how the callee is deployed.
 */
export class RuntimeRoutedTransport extends Transport {
  constructor(
    private readonly functionNames: ServiceFunctionNames,
    private readonly functions: Transport,
    private readonly servers: Transport,
  ) {
    super();
  }

  override invoke(
    callId: string,
    input: unknown,
    meta: RpcMeta,
  ): Promise<RpcOutcome<unknown>> {
    return this.functionNames.covers(callId)
      ? this.functions.invoke(callId, input, meta)
      : this.servers.invoke(callId, input, meta);
  }
}
