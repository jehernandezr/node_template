import type { OperationDefinition } from '@contracts/platform';
import type {
  RequestContextData,
  RequestContextStore,
} from '@platform/observability';
import type { CallOutcome } from '@platform/primitives';
import type { OperationOutputOf } from '../../../contract/operation-io.type.js';
import type { HandlerResult } from '../../handler-result.js';
import { OperationHandler } from '../../operation-handler.js';

/** Handler that stores the request context it runs in. */
export class ContextCapturingHandler<
  S extends OperationDefinition = OperationDefinition,
> extends OperationHandler<S> {
  seen: RequestContextData | undefined;

  constructor(
    private readonly context: RequestContextStore,
    private readonly outcome: CallOutcome<unknown>,
  ) {
    super();
  }

  override async handle(): Promise<HandlerResult<OperationOutputOf<S>>> {
    await Promise.resolve();
    this.seen = this.context.current();
    return { outcome: this.outcome as CallOutcome<OperationOutputOf<S>> };
  }
}
