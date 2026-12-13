import { FixedClock } from '@platform/kernel/test-utils';
import { InternalApiError } from '../../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../../errors/internal-api-error-code.enum.ts';
import { InternalHeader } from '../../transport/internal-header.enum.ts';
import { HmacInternalRpcAuthenticator } from '../hmac-internal-rpc-authenticator.ts';
import { HmacSigner } from '../../signing/hmac-signer.ts';
import type { SignableRequest } from '../signable-request.ts';
import { LogLevel } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';

const SECRET = 'test-secret-of-the-authenticator';
const PATH = '/internal/calls/billing.invoices.create.v1';
const BODY = { input: { amount: 1 } };
const START = new Date('2026-01-01T00:00:00.000Z');

/** Request signed by a signer with the given clock, as the transport sends it. */
async function signed(
  clock: FixedClock,
  overrides: { secret?: string; body?: unknown; path?: string } = {},
): Promise<SignableRequest> {
  const headers: Record<string, string> = {
    [InternalHeader.IdempotencyKey]: 'key-1',
    [InternalHeader.Deadline]: '1767225600000',
    [InternalHeader.TenantId]: 'tenant-1',
  };
  const signer = new HmacSigner(overrides.secret ?? SECRET, clock);
  const signature = await signer.sign({
    method: 'POST',
    path: PATH,
    body: BODY,
    headers,
  });
  return {
    method: 'POST',
    path: overrides.path ?? PATH,
    body: overrides.body ?? BODY,
    headers: { ...headers, ...signature },
  };
}

describe('HmacInternalRpcAuthenticator', () => {
  it('accepts a request signed with the same secret and clock', async () => {
    const clock = new FixedClock(START);
    const authenticator = new HmacInternalRpcAuthenticator([SECRET], clock);

    await expect(
      authenticator.authenticate(await signed(clock)),
    ).resolves.toEqual({});
  });

  it('accepts a request whose traceparent the HTTP instrumentation replaced after signing', async () => {
    const clock = new FixedClock(START);
    const authenticator = new HmacInternalRpcAuthenticator([SECRET], clock);
    const request = await signed(clock);

    await expect(
      authenticator.authenticate({
        ...request,
        headers: {
          ...request.headers,
          [InternalHeader.Traceparent]:
            '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
        },
      }),
    ).resolves.toEqual({});
  });

  describe('during a rotation', () => {
    const PREVIOUS = 'previous-secret-of-the-authenticator';

    it.each([
      ['the current secret', SECRET],
      ['the previous secret', PREVIOUS],
    ])('accepts a request signed with %s', async (_label, secret) => {
      const clock = new FixedClock(START);
      const authenticator = new HmacInternalRpcAuthenticator(
        [SECRET, PREVIOUS],
        clock,
      );

      await expect(
        authenticator.authenticate(await signed(clock, { secret })),
      ).resolves.toEqual({});
    });

    it('rejects a request signed with any other secret', async () => {
      const clock = new FixedClock(START);
      const authenticator = new HmacInternalRpcAuthenticator(
        [SECRET, PREVIOUS],
        clock,
      );

      await expect(
        authenticator.authenticate(
          await signed(clock, { secret: 'other-secret' }),
        ),
      ).rejects.toMatchObject({ code: InternalApiErrorCode.Unauthenticated });
    });
  });

  it('needs at least one secret', () => {
    const build = () =>
      new HmacInternalRpcAuthenticator([], new FixedClock(START));

    expect(build).toThrow(InternalApiError);
    expect(build).toThrow(
      expect.objectContaining({
        code: InternalApiErrorCode.InvalidConfiguration,
      }),
    );
  });

  it.each([
    ['another format version', '1', '1'],
    ['no format version', undefined, 'none'],
  ])(
    'rejects a request signed with %s and logs both versions',
    async (_label, version, logged) => {
      const clock = new FixedClock(START);
      const logger = new RecordingLogger();
      const authenticator = new HmacInternalRpcAuthenticator(
        [SECRET],
        clock,
        undefined,
        logger,
      );
      const request = await signed(clock);

      await expect(
        authenticator.authenticate({
          ...request,
          headers: {
            ...request.headers,
            [InternalHeader.SignatureVersion]: version,
          },
        }),
      ).rejects.toMatchObject({
        code: InternalApiErrorCode.Unauthenticated,
      });
      expect(logger.warnings).toEqual([
        {
          level: LogLevel.Warn,
          message: 'internal RPC signed with another HMAC format version',
          fields: { receivedVersion: logged, expectedVersion: '2' },
        },
      ]);
    },
  );

  it.each([
    [
      'another secret',
      async (clock: FixedClock) => signed(clock, { secret: 'other-secret' }),
    ],
    [
      'an altered body',
      async (clock: FixedClock) => {
        const request = await signed(clock);
        return { ...request, body: { input: { amount: 999 } } };
      },
    ],
    [
      'an altered tenant header',
      async (clock: FixedClock) => {
        const request = await signed(clock);
        return {
          ...request,
          headers: {
            ...request.headers,
            [InternalHeader.TenantId]: 'tenant-2',
          },
        };
      },
    ],
    [
      'an altered path',
      async (clock: FixedClock) =>
        signed(clock, {
          path: '/internal/calls/billing.invoices.delete.v1',
        }),
    ],
    [
      'no signature',
      async (clock: FixedClock) => {
        const request = await signed(clock);
        const headers = { ...request.headers };
        delete headers[InternalHeader.Signature];
        return { ...request, headers };
      },
    ],
    [
      'no timestamp',
      async (clock: FixedClock) => {
        const request = await signed(clock);
        const headers = { ...request.headers };
        delete headers[InternalHeader.Timestamp];
        return { ...request, headers };
      },
    ],
    [
      'a timestamp that is not a number',
      async (clock: FixedClock) => {
        const request = await signed(clock);
        return {
          ...request,
          headers: { ...request.headers, [InternalHeader.Timestamp]: 'abc' },
        };
      },
    ],
    [
      'a signature of another length',
      async (clock: FixedClock) => {
        const request = await signed(clock);
        return {
          ...request,
          headers: { ...request.headers, [InternalHeader.Signature]: 'ab' },
        };
      },
    ],
    [
      'a body that cannot be signed',
      async (clock: FixedClock) => {
        const request = await signed(clock);
        return { ...request, body: undefined };
      },
    ],
    [
      'a timestamp 61 seconds in the past',
      async (clock: FixedClock) => {
        const request = await signed(clock);
        clock.advance(61_000);
        return request;
      },
    ],
    [
      'a timestamp 61 seconds in the future',
      async (clock: FixedClock) => {
        const request = await signed(clock);
        clock.advance(-61_000);
        return request;
      },
    ],
  ])('rejects a request with %s', async (_label, build) => {
    const clock = new FixedClock(START);
    const authenticator = new HmacInternalRpcAuthenticator([SECRET], clock);
    const request = await build(clock);

    await expect(authenticator.authenticate(request)).rejects.toMatchObject({
      code: InternalApiErrorCode.Unauthenticated,
    });
  });

  it.each([
    ['a timestamp 59 seconds in the past', -59_000],
    ['a timestamp 59 seconds in the future', 59_000],
  ])('accepts a request with %s', async (_label, shiftMs) => {
    const clock = new FixedClock(START);
    const authenticator = new HmacInternalRpcAuthenticator([SECRET], clock);
    const request = await signed(clock);
    clock.advance(shiftMs);

    await expect(authenticator.authenticate(request)).resolves.toEqual({});
  });

  it('gives the same message for two different reasons to reject', async () => {
    const clock = new FixedClock(START);
    const authenticator = new HmacInternalRpcAuthenticator([SECRET], clock);
    const wrongSecret = await signed(clock, { secret: 'other-secret' });
    const missingSignature = await signed(clock);
    const headers = { ...missingSignature.headers };
    delete headers[InternalHeader.Signature];

    const first = authenticator.authenticate(wrongSecret);
    const second = authenticator.authenticate({ ...missingSignature, headers });

    await expect(first).rejects.toThrow(
      'The internal RPC is not authenticated',
    );
    await expect(second).rejects.toThrow(
      'The internal RPC is not authenticated',
    );
  });
});
