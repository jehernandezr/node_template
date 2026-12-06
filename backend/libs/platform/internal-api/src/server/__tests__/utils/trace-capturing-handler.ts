import type { CallDefinition } from '@contracts/platform';
import type { TraceContextRestorer } from '@platform/observability';
import type { CallOutcome } from '@platform/primitives';
import type { CallOutputOf } from '../../../contract/call-io.type.ts';
import type { HandlerResult } from '../../handler-result.ts';
import { CallHandler } from '../../call-handler.ts';

/** Handler that stores the `traceparent` of the active span when it runs. */
export class TraceCapturingHandler<
  S extends CallDefinition = CallDefinition,
> extends CallHandler<S> {
  seen: string | undefined = 'unset';

  constructor(
    private readonly restorer: TraceContextRestorer,
    private readonly outcome: CallOutcome<unknown>,
  ) {
    super();
  }

  override async handle(): Promise<HandlerResult<CallOutputOf<S>>> {
    await Promise.resolve();
    this.seen = this.restorer.current();
    return { outcome: this.outcome as CallOutcome<CallOutputOf<S>> };
  }
}
