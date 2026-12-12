import { Injectable } from '@nestjs/common';
import { RpcOutcome } from '@platform/primitives';
import { InternalHandler } from '../../internal-handler.decorator.ts';
import type { HandlerResult } from '../../../server/handler-result.ts';
import { ExplorerRpcs } from './explorer-rpcs.ts';

/** Provider with two methods that handle the same RPC. */
@Injectable()
export class DuplicateHandlers {
  @InternalHandler(ExplorerRpcs.Count)
  first(): Promise<HandlerResult<unknown>> {
    return Promise.resolve({ outcome: RpcOutcome.success({ total: 1 }) });
  }

  @InternalHandler(ExplorerRpcs.Count)
  second(): Promise<HandlerResult<unknown>> {
    return Promise.resolve({ outcome: RpcOutcome.success({ total: 2 }) });
  }
}
