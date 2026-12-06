import { Injectable } from '@nestjs/common';
import { CallOutcome } from '@platform/primitives';
import { InternalHandler } from '../../internal-handler.decorator.ts';
import type { HandlerInputOf } from '../../../contract/call-io.type.ts';
import type { HandlerResult } from '../../../server/handler-result.ts';
import { ExplorerCalls } from './explorer-calls.ts';

/** Provider with decorated methods that count their calls. */
@Injectable()
export class DecoratedHandlers {
  countCalls = 0;
  echoCalls = 0;

  @InternalHandler(ExplorerCalls.Count)
  count(): Promise<HandlerResult<unknown>> {
    this.countCalls += 1;
    return Promise.resolve({ outcome: CallOutcome.success({ total: 3 }) });
  }

  @InternalHandler(ExplorerCalls.Echo)
  echo(
    input: HandlerInputOf<typeof ExplorerCalls.Echo>,
  ): Promise<HandlerResult<unknown>> {
    this.echoCalls += 1;
    return Promise.resolve({
      outcome: CallOutcome.success({ sku: input.sku }),
    });
  }
}
