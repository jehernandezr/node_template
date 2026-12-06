import { Injectable } from '@nestjs/common';
import { CallOutcome } from '@platform/primitives';
import { InternalHandler } from '../../internal-handler.decorator.ts';
import type { HandlerResult } from '../../../server/handler-result.ts';
import { ExplorerCalls } from './explorer-calls.ts';

/** Provider with two methods that handle the same call. */
@Injectable()
export class DuplicateHandlers {
  @InternalHandler(ExplorerCalls.Count)
  first(): Promise<HandlerResult<unknown>> {
    return Promise.resolve({ outcome: CallOutcome.success({ total: 1 }) });
  }

  @InternalHandler(ExplorerCalls.Count)
  second(): Promise<HandlerResult<unknown>> {
    return Promise.resolve({ outcome: CallOutcome.success({ total: 2 }) });
  }
}
