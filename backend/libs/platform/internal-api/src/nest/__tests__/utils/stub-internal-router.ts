import { CallOutcome, type CallOutcome as Outcome } from '@platform/primitives';
import { CallResolver } from '../../../contract/call-resolver.js';
import { InternalRouter } from '../../../server/internal-router.js';
import type { CallMeta } from '../../../transport/call-meta.js';

/** Call received by the test router. */
export interface RouterCall {
  readonly callId: string;
  readonly input: unknown;
  readonly meta: CallMeta;
}

/** Test router that records the calls and responds with what was programmed. */
export class StubInternalRouter extends InternalRouter {
  readonly calls: RouterCall[] = [];
  private result: Outcome<unknown> = CallOutcome.success(null);

  constructor() {
    super(
      new CallResolver(),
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
    meta: CallMeta,
  ): Promise<Outcome<unknown>> {
    this.calls.push({ callId, input: rawInput, meta });
    return Promise.resolve(this.result);
  }
}
