import { FixedClock } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { InternalApiReason } from '../../contract/internal-api-reason.enum.ts';
import { InternalApiErrorCode } from '../../errors/internal-api-error-code.enum.ts';
import { DirectInvocationHandler } from '../../server/direct-invocation-handler.ts';
import { StubInternalRouter } from '../../server/__tests__/utils/stub-internal-router.ts';
import { FunctionReplyKind } from '../function-reply-kind.enum.ts';
import { InternalHeader } from '../internal-header.enum.ts';
import { InternalInvocationProtocol } from '../internal-invocation-protocol.enum.ts';
import { LambdaTransport } from '../lambda-transport.ts';
import { RpcMetaReader } from '../rpc-meta-reader.ts';
import { ServiceFunctionNames } from '../service-function-names.ts';
import { FakeFunctionInvoker } from '../../__tests__/utils/index.ts';

const CALL_ID = 'tasks.tasks.create.v1';
const FUNCTION_NAME = 'acme-dev-tasks-api';

describe('LambdaTransport', () => {
  const clock = new FixedClock();
  const meta = {
    idempotencyKey: 'key-1',
    deadline: clock.now().getTime() + 5000,
    traceparent: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
    tenantId: 'tenant-1',
    actorId: 'actor-1',
  };

  function build(invoker: FakeFunctionInvoker): LambdaTransport {
    return new LambdaTransport(
      new ServiceFunctionNames({ tasks: FUNCTION_NAME }),
      invoker,
    );
  }

  it('invokes the function of the owning service with the RPC and its metadata', async () => {
    const invoker = new FakeFunctionInvoker();
    invoker.replyWith({
      kind: FunctionReplyKind.Returned,
      payload: JSON.stringify({ outcome: RpcOutcome.success(null) }),
    });
    const controller = new AbortController();

    await build(invoker).invoke(
      CALL_ID,
      { title: 'Write' },
      { ...meta, signal: controller.signal },
    );

    expect(invoker.invocations).toEqual([
      {
        functionName: FUNCTION_NAME,
        event: {
          protocol: InternalInvocationProtocol.V1,
          callId: CALL_ID,
          input: { title: 'Write' },
          headers: {
            [InternalHeader.IdempotencyKey]: 'key-1',
            [InternalHeader.Deadline]: String(meta.deadline),
            [InternalHeader.Traceparent]: meta.traceparent,
            [InternalHeader.TenantId]: 'tenant-1',
            [InternalHeader.ActorId]: 'actor-1',
          },
        },
        signal: controller.signal,
      },
    ]);
  });

  it('returns the outcome the function returned', async () => {
    const invoker = new FakeFunctionInvoker();
    invoker.replyWith({
      kind: FunctionReplyKind.Returned,
      payload: JSON.stringify({ outcome: RpcOutcome.success({ id: 't-1' }) }),
    });

    await expect(build(invoker).invoke(CALL_ID, {}, meta)).resolves.toEqual(
      RpcOutcome.success({ id: 't-1' }),
    );
  });

  it.each([
    ['text that is not JSON', 'not json'],
    ['JSON without an outcome', JSON.stringify({ result: 1 })],
    [
      'an outcome of an unknown kind',
      JSON.stringify({ outcome: { kind: 'x' } }),
    ],
  ])('rejects a payload with %s as an invalid response', async (_, payload) => {
    const invoker = new FakeFunctionInvoker();
    invoker.replyWith({ kind: FunctionReplyKind.Returned, payload });

    await expect(build(invoker).invoke(CALL_ID, {}, meta)).resolves.toEqual(
      RpcOutcome.protocolViolation(InternalApiReason.InvalidResponse),
    );
  });

  it('reports a function that failed while running as uncertain', async () => {
    const invoker = new FakeFunctionInvoker();
    invoker.replyWith({ kind: FunctionReplyKind.Failed, error: 'Unhandled' });

    await expect(build(invoker).invoke(CALL_ID, {}, meta)).resolves.toEqual(
      RpcOutcome.uncertain(InternalApiReason.FunctionFailed),
    );
  });

  it('reports a function the platform did not run as a transient failure', async () => {
    const invoker = new FakeFunctionInvoker();
    invoker.replyWith({
      kind: FunctionReplyKind.Rejected,
      error: 'TooManyRequestsException',
    });

    await expect(build(invoker).invoke(CALL_ID, {}, meta)).resolves.toEqual(
      RpcOutcome.transientFailure(InternalApiReason.FunctionRejected),
    );
  });

  it('propagates an error of the invoker', async () => {
    const invoker = new FakeFunctionInvoker();
    invoker.failWith(new TypeError('socket hang up'));

    await expect(
      build(invoker).invoke(CALL_ID, {}, meta),
    ).rejects.toBeInstanceOf(TypeError);
  });

  it('rejects a service without a function name without invoking anything', async () => {
    const invoker = new FakeFunctionInvoker();

    await expect(
      build(invoker).invoke('billing.accounts.open.v1', {}, meta),
    ).rejects.toMatchObject({ code: InternalApiErrorCode.UnknownService });
    expect(invoker.invocations).toHaveLength(0);
  });

  it('reaches the router of the function that serves the RPC with the same metadata', async () => {
    const router = new StubInternalRouter();
    router.respondWith(RpcOutcome.success({ id: 't-2' }));
    const handler = new DirectInvocationHandler(router, new RpcMetaReader());
    const invoker = new FakeFunctionInvoker();
    invoker.serveWith(async (event) => {
      if (!DirectInvocationHandler.accepts(event)) {
        throw new Error('The function did not accept the event');
      }
      return {
        kind: FunctionReplyKind.Returned,
        payload: JSON.stringify(await handler.handle(event)),
      };
    });

    const outcome = await build(invoker).invoke(
      CALL_ID,
      { title: 'Write' },
      meta,
    );

    expect(outcome).toEqual(RpcOutcome.success({ id: 't-2' }));
    expect(router.calls).toEqual([
      {
        callId: CALL_ID,
        input: { title: 'Write' },
        meta: {
          idempotencyKey: 'key-1',
          deadline: meta.deadline,
          traceparent: meta.traceparent,
          tenantId: 'tenant-1',
          actorId: 'actor-1',
        },
      },
    ]);
  });
});
