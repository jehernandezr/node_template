import {
  DirectInvocationHandler,
  RpcMetaReader,
  type InternalInvocation,
  type InternalResponse,
} from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';

/** `DirectInvocationHandler` of a service under test: records each invocation and answers a success with its RPC id. */
export class RecordingDirectInvocationHandler extends DirectInvocationHandler {
  readonly invocations: InternalInvocation[] = [];

  constructor() {
    super(undefined as never, new RpcMetaReader());
  }

  override async handle(
    invocation: InternalInvocation,
  ): Promise<InternalResponse> {
    this.invocations.push(invocation);
    return { outcome: RpcOutcome.success({ callId: invocation.callId }) };
  }
}
