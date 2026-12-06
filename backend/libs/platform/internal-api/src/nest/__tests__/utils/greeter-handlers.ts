import { Injectable } from '@nestjs/common';
import { CallOutcome } from '@platform/primitives';
import { InternalHandler } from '../../internal-handler.decorator.ts';
import type { HandlerResult } from '../../../server/handler-result.ts';
import type { CallMeta } from '../../../transport/call-meta.ts';
import { E2eCalls } from './e2e-calls.ts';

/** Server handlers of the end-to-end flow, with public counters to verify it. */
@Injectable()
export class GreeterHandlers {
  greetCalls = 0;
  flakyCalls = 0;
  lastContext: CallMeta | undefined;

  @InternalHandler(E2eCalls.Greet)
  greet(
    input: { name: string },
    context: CallMeta,
  ): Promise<HandlerResult<{ greeting: string }>> {
    this.greetCalls += 1;
    this.lastContext = context;
    return Promise.resolve({
      outcome: CallOutcome.success({ greeting: `Hello ${input.name}` }),
    });
  }

  @InternalHandler(E2eCalls.Flaky)
  flaky(): Promise<HandlerResult<{ attempts: number }>> {
    this.flakyCalls += 1;
    if (this.flakyCalls === 1) {
      return Promise.resolve({ outcome: CallOutcome.transientFailure('busy') });
    }
    return Promise.resolve({
      outcome: CallOutcome.success({ attempts: this.flakyCalls }),
    });
  }
}
