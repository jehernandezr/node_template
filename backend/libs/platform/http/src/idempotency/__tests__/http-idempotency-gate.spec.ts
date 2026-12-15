import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { InMemoryIdempotencyStore } from '@platform/primitives';
import type { HttpRequestView } from '../../http-request-view.ts';
import { HttpIdempotencyDecisionKind } from '../http-idempotency-decision.ts';
import { HttpIdempotencyGate } from '../http-idempotency-gate.ts';
import type { StoredHttpResponse } from '../stored-http-response.ts';

const request: HttpRequestView = {
  method: 'POST',
  path: '/v1/payments',
  headers: {},
  query: {},
  params: {},
  body: { amount: 1 },
};
const scope = {
  routeId: 'demo.payments.create',
  actorId: 'u1',
  tenantId: 't1',
};

function gate(): HttpIdempotencyGate {
  const clock = new FixedClock();
  return new HttpIdempotencyGate(
    new InMemoryIdempotencyStore<StoredHttpResponse>(
      clock,
      new SequentialIdGenerator(),
    ),
    clock,
  );
}

describe('HttpIdempotencyGate', () => {
  it('answers 409 with Retry-After while the first attempt still runs', async () => {
    const subject = gate();
    await subject.claim(scope, 'k', request, 10_000);

    await expect(
      subject.claim(scope, 'k', request, 10_000),
    ).rejects.toMatchObject({
      code: 'PLATFORM.HTTP.IDEMPOTENCY_IN_PROGRESS',
      retryAfterSeconds: expect.any(Number),
    });
  });

  it('scopes the key to the actor, so another user with the same key runs', async () => {
    const subject = gate();
    const first = await subject.claim(scope, 'k', request);
    if (first.kind !== HttpIdempotencyDecisionKind.Proceed) {
      throw new Error('expected proceed');
    }
    await subject.complete(first.claim, { body: { run: 1 } });

    const other = await subject.claim(
      { ...scope, actorId: 'u2' },
      'k',
      request,
    );

    expect(other.kind).toBe(HttpIdempotencyDecisionKind.Proceed);
  });

  it('replays the stored body after completion', async () => {
    const subject = gate();
    const first = await subject.claim(scope, 'k', request);
    if (first.kind !== HttpIdempotencyDecisionKind.Proceed) {
      throw new Error('expected proceed');
    }
    await subject.complete(first.claim, { body: { run: 1 } });

    await expect(subject.claim(scope, 'k', request)).resolves.toEqual({
      kind: HttpIdempotencyDecisionKind.Replay,
      response: { body: { run: 1 } },
    });
  });

  it.each([[['a', 'b']], [''], ['x'.repeat(256)], ['tab\tkey']])(
    'rejects the header value %j',
    (raw: string | string[]) => {
      expect(() => HttpIdempotencyGate.keyOf(raw)).toThrow(
        expect.objectContaining({
          code: 'PLATFORM.HTTP.IDEMPOTENCY_KEY_INVALID',
        }),
      );
    },
  );

  it('reads an absent header as no key', () => {
    expect(HttpIdempotencyGate.keyOf(undefined)).toBeNull();
  });
});
