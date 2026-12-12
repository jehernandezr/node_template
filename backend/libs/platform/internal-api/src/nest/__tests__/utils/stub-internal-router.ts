import { RpcOutcome, type RpcOutcome as Outcome } from '@platform/primitives';
import { RpcResolver } from '../../../contract/rpc-resolver.ts';
import { InternalRouter } from '../../../server/internal-router.ts';
import type { RpcMeta } from '../../../transport/rpc-meta.ts';

/** Call received by the test router. */
export interface RouterRpc {
  readonly callId: string;
  readonly input: unknown;
  readonly meta: RpcMeta;
}

/** Test router that records the RPCs and responds with what was programmed. */
export class StubInternalRouter extends InternalRouter {
  readonly calls: RouterRpc[] = [];
  private result: Outcome<unknown> = RpcOutcome.success(null);

  constructor() {
    super(
      new RpcResolver(),
      undefined as never,
      undefined as never,
      undefined as never,
    );
  }

  /** Sets the result the next call returns. */
  respondWith(outcome: Outcome<unknown>): void {
    this.result = outcome;
  }

  override handle(
    callId: string,
    rawInput: unknown,
    meta: RpcMeta,
  ): Promise<Outcome<unknown>> {
    this.calls.push({ callId, input: rawInput, meta });
    return Promise.resolve(this.result);
  }
}
