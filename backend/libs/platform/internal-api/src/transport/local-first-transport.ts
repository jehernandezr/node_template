import type { CallOutcome } from '@platform/primitives';
import type { CallMeta } from './call-meta.ts';
import { Transport } from './transport.ts';

/**
 * The service's own calls go through the process router and those of the others, over the network. This way a
 * service that orchestrates its own calls in a saga does not need its own URL nor calls itself over HTTP.
 */
export class LocalFirstTransport extends Transport {
  constructor(
    private readonly ownCalls: ReadonlySet<string>,
    private readonly local: Transport,
    private readonly remote: Transport,
  ) {
    super();
  }

  override invoke(
    callId: string,
    input: unknown,
    meta: CallMeta,
  ): Promise<CallOutcome<unknown>> {
    return this.ownCalls.has(callId)
      ? this.local.invoke(callId, input, meta)
      : this.remote.invoke(callId, input, meta);
  }
}
