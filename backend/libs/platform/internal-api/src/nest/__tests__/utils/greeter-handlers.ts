import { Injectable } from '@nestjs/common';
import { RpcOutcome } from '@platform/primitives';
import { InternalHandler } from '../../internal-handler.decorator.ts';
import type { HandlerResult } from '../../../server/handler-result.ts';
import type { RpcMeta } from '../../../transport/rpc-meta.ts';
import { E2eCalls } from './e2e-rpcs.ts';

/** Server handlers of the end-to-end flow, with public counters to verify it. */
@Injectable()
export class GreeterHandlers {
  greetCalls = 0;
  flakyCalls = 0;
  lastContext: RpcMeta | undefined;

  @InternalHandler(E2eCalls.Greet)
  greet(
    input: { name: string },
    context: RpcMeta,
  ): Promise<HandlerResult<{ greeting: string }>> {
    this.greetCalls += 1;
    this.lastContext = context;
    return Promise.resolve({
      outcome: RpcOutcome.success({ greeting: `Hello ${input.name}` }),
    });
  }

  @InternalHandler(E2eCalls.Flaky)
  flaky(): Promise<HandlerResult<{ attempts: number }>> {
    this.flakyCalls += 1;
    if (this.flakyCalls === 1) {
      return Promise.resolve({ outcome: RpcOutcome.transientFailure('busy') });
    }
    return Promise.resolve({
      outcome: RpcOutcome.success({ attempts: this.flakyCalls }),
    });
  }
}
