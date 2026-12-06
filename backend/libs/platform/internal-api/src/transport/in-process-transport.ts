import type { CallOutcome } from '@platform/primitives';
import type { InternalRouter } from '../server/internal-router.ts';
import type { CallMeta } from './call-meta.ts';
import { Transport } from './transport.ts';

/** Transport that calls an `InternalRouter` in the same process. */
export class InProcessTransport extends Transport {
  constructor(private readonly router: InternalRouter) {
    super();
  }

  override invoke(
    callId: string,
    input: unknown,
    meta: CallMeta,
  ): Promise<CallOutcome<unknown>> {
    return this.router.handle(callId, input, meta);
  }
}
