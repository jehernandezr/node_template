import { RpcOutcome } from '@platform/primitives';
import { InternalApiReason } from '../../contract/internal-api-reason.enum.ts';
import { InternalHeader } from '../../transport/internal-header.enum.ts';
import type { InternalInvocation } from '../../transport/internal-invocation.ts';
import { InternalInvocationProtocol } from '../../transport/internal-invocation-protocol.enum.ts';
import { RpcMetaReader } from '../../transport/rpc-meta-reader.ts';
import { DirectInvocationHandler } from '../direct-invocation-handler.ts';
import { StubInternalRouter } from './utils/stub-internal-router.ts';

const CALL_ID = 'tasks.tasks.create.v1';
const DEADLINE = 1767225600000;

function anInvocation(
  overrides: Partial<Record<keyof InternalInvocation, unknown>> = {},
): InternalInvocation {
  return {
    protocol: InternalInvocationProtocol.V1,
    callId: CALL_ID,
    input: { title: 'Write' },
    headers: {
      [InternalHeader.IdempotencyKey]: 'key-1',
      [InternalHeader.Deadline]: String(DEADLINE),
      [InternalHeader.TenantId]: 'tenant-1',
    },
    ...overrides,
  } as InternalInvocation;
}

describe('DirectInvocationHandler', () => {
  function setup() {
    const router = new StubInternalRouter();
    return {
      router,
      handler: new DirectInvocationHandler(router, new RpcMetaReader()),
    };
  }

  it('accepts only events of the internal invocation protocol', () => {
    expect(DirectInvocationHandler.accepts(anInvocation())).toBe(true);
    expect(
      DirectInvocationHandler.accepts({ requestContext: { elb: {} } }),
    ).toBe(false);
    expect(DirectInvocationHandler.accepts({ protocol: 'other' })).toBe(false);
    expect(DirectInvocationHandler.accepts(null)).toBe(false);
  });

  it('hands the RPC and its metadata to the router and returns its outcome', async () => {
    const { router, handler } = setup();
    router.respondWith(RpcOutcome.success({ id: 't-1' }));

    const response = await handler.handle(anInvocation());

    expect(response).toEqual({ outcome: RpcOutcome.success({ id: 't-1' }) });
    expect(router.calls).toEqual([
      {
        callId: CALL_ID,
        input: { title: 'Write' },
        meta: {
          idempotencyKey: 'key-1',
          deadline: DEADLINE,
          tenantId: 'tenant-1',
        },
      },
    ]);
  });

  it('drops the internal cause of an uncertain outcome', async () => {
    const { router, handler } = setup();
    router.respondWith(
      RpcOutcome.uncertain('commit-failed', new Error('connection reset')),
    );

    await expect(handler.handle(anInvocation())).resolves.toEqual({
      outcome: RpcOutcome.uncertain('commit-failed'),
    });
  });

  it.each([
    ['a call id that is not text', { callId: 7 }],
    ['headers that are not an object', { headers: 'x' }],
    [
      'headers without the idempotency key',
      { headers: { [InternalHeader.Deadline]: '1' } },
    ],
    [
      'a deadline that is not a number',
      {
        headers: {
          [InternalHeader.IdempotencyKey]: 'k',
          [InternalHeader.Deadline]: 'soon',
        },
      },
    ],
  ])(
    'rejects an invocation with %s without reaching the router',
    async (_, overrides) => {
      const { router, handler } = setup();

      await expect(handler.handle(anInvocation(overrides))).resolves.toEqual({
        outcome: RpcOutcome.protocolViolation(InternalApiReason.InvalidRequest),
      });
      expect(router.calls).toHaveLength(0);
    },
  );
});
