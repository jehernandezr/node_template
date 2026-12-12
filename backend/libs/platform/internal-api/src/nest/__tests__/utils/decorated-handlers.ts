import { Injectable } from '@nestjs/common';
import { RpcOutcome } from '@platform/primitives';
import { InternalHandler } from '../../internal-handler.decorator.ts';
import type { HandlerInputOf } from '../../../contract/rpc-io.type.ts';
import type { HandlerResult } from '../../../server/handler-result.ts';
import { ExplorerRpcs } from './explorer-rpcs.ts';

/** Provider with decorated methods that count their RPCs. */
@Injectable()
export class DecoratedHandlers {
  countCalls = 0;
  echoCalls = 0;

  @InternalHandler(ExplorerRpcs.Count)
  count(): Promise<HandlerResult<unknown>> {
    this.countCalls += 1;
    return Promise.resolve({ outcome: RpcOutcome.success({ total: 3 }) });
  }

  @InternalHandler(ExplorerRpcs.Echo)
  echo(
    input: HandlerInputOf<typeof ExplorerRpcs.Echo>,
  ): Promise<HandlerResult<unknown>> {
    this.echoCalls += 1;
    return Promise.resolve({
      outcome: RpcOutcome.success({ sku: input.sku }),
    });
  }
}
