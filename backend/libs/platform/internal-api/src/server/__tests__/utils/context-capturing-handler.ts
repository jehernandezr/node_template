import type { CallDefinition } from '@contracts/platform';
import type {
  RequestContextData,
  RequestContextStore,
} from '@platform/observability';
import type { CallOutcome } from '@platform/primitives';
import type { CallOutputOf } from '../../../contract/call-io.type.ts';
import type { HandlerResult } from '../../handler-result.ts';
import { CallHandler } from '../../call-handler.ts';

/** Handler that stores the request context it runs in. */
export class ContextCapturingHandler<
  S extends CallDefinition = CallDefinition,
> extends CallHandler<S> {
  seen: RequestContextData | null = null;

  constructor(
    private readonly context: RequestContextStore,
    private readonly outcome: CallOutcome<unknown>,
  ) {
    super();
  }

  override async handle(): Promise<HandlerResult<CallOutputOf<S>>> {
    await Promise.resolve();
    this.seen = this.context.current();
    return { outcome: this.outcome as CallOutcome<CallOutputOf<S>> };
  }
}
