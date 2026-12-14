import { RpcOutcome, type RpcOutcome as Outcome } from '@platform/primitives';
import { InternalApiReason } from '../contract/internal-api-reason.enum.ts';
import type { FunctionInvoker } from './function-invoker.ts';
import type { FunctionReply } from './function-reply.ts';
import { FunctionReplyKind } from './function-reply-kind.enum.ts';
import type { InternalInvocation } from './internal-invocation.ts';
import { InternalInvocationProtocol } from './internal-invocation-protocol.enum.ts';
import { OutcomeBody } from './outcome-body.ts';
import { RpcMetaHeaders } from './rpc-meta-headers.ts';
import type { RpcMeta } from './rpc-meta.ts';
import type { ServiceFunctionNames } from './service-function-names.ts';
import { Transport } from './transport.ts';

/**
 * Transport that invokes the function of the owning service directly, for a service that runs on functions instead
 * of a server. Permission to invoke the function authenticates the call, so nothing is signed. It makes a single
 * attempt: retries belong to the `InternalClient`.
 */
export class LambdaTransport extends Transport {
  constructor(
    private readonly functionNames: ServiceFunctionNames,
    private readonly invoker: FunctionInvoker,
  ) {
    super();
  }

  /**
   * Invokes the function of the service that owns `callId` with an `InternalInvocation` of protocol
   * `InternalInvocationProtocol.V1`, the input and `RpcMetaHeaders.of(meta)`, passing `meta.signal`. Then:
   * - returned: the `{ outcome }` of its payload, or `protocol-violation` `invalid-response` for another payload;
   * - failed: `uncertain` `function-failed`, since the function may have applied its effects;
   * - rejected: `transient-failure` `function-rejected`, since the RPC did not start.
   * Errors of the invoker propagate: the resilience registry classifies them.
   * @throws InternalApiError `UnknownService` if there is no function name for the RPC's service.
   */
  override async invoke(
    callId: string,
    input: unknown,
    meta: RpcMeta,
  ): Promise<Outcome<unknown>> {
    const functionName = this.functionNames.nameFor(callId);
    const invocation: InternalInvocation = {
      protocol: InternalInvocationProtocol.V1,
      callId,
      input,
      headers: RpcMetaHeaders.of(meta),
    };
    const reply = await this.invoker.invoke(
      functionName,
      JSON.stringify(invocation),
      meta.signal,
    );
    return LambdaTransport.outcomeOf(reply);
  }

  private static outcomeOf(reply: FunctionReply): Outcome<unknown> {
    switch (reply.kind) {
      case FunctionReplyKind.Returned:
        return OutcomeBody.parse(reply.payload);
      case FunctionReplyKind.Failed:
        return RpcOutcome.uncertain(InternalApiReason.FunctionFailed);
      case FunctionReplyKind.Rejected:
        return RpcOutcome.transientFailure(InternalApiReason.FunctionRejected);
    }
  }
}
