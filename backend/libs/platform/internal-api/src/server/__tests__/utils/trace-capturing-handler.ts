import type { RpcDefinition } from '@contracts/platform';
import type { TraceContextRestorer } from '@platform/observability';
import type { RpcOutcome } from '@platform/primitives';
import type { RpcOutputOf } from '../../../contract/rpc-io.type.ts';
import type { HandlerResult } from '../../handler-result.ts';
import { RpcHandler } from '../../rpc-handler.ts';

/** Handler that stores the `traceparent` of the active span when it runs. */
export class TraceCapturingHandler<
  S extends RpcDefinition = RpcDefinition,
> extends RpcHandler<S> {
  seen: string | null = 'unset';

  constructor(
    private readonly restorer: TraceContextRestorer,
    private readonly outcome: RpcOutcome<unknown>,
  ) {
    super();
  }

  override async handle(): Promise<HandlerResult<RpcOutputOf<S>>> {
    await Promise.resolve();
    this.seen = this.restorer.current();
    return { outcome: this.outcome as RpcOutcome<RpcOutputOf<S>> };
  }
}
