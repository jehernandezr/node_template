import type { RpcDefinition } from '@contracts/platform';
import type {
  RequestContextData,
  RequestContextStore,
} from '@platform/observability';
import type { RpcOutcome } from '@platform/primitives';
import type { RpcOutputOf } from '../../../contract/rpc-io.type.ts';
import type { HandlerResult } from '../../handler-result.ts';
import { RpcHandler } from '../../rpc-handler.ts';

/** Handler that stores the request context it runs in. */
export class ContextCapturingHandler<
  S extends RpcDefinition = RpcDefinition,
> extends RpcHandler<S> {
  seen: RequestContextData | null = null;

  constructor(
    private readonly context: RequestContextStore,
    private readonly outcome: RpcOutcome<unknown>,
  ) {
    super();
  }

  override async handle(): Promise<HandlerResult<RpcOutputOf<S>>> {
    await Promise.resolve();
    this.seen = this.context.current();
    return { outcome: this.outcome as RpcOutcome<RpcOutputOf<S>> };
  }
}
