import { PlatformErrorCode } from '@contracts/platform';
import { GetUserProfileRpc, IdentityErrorCode } from '@contracts/identity';
import {
  HmacSigner,
  HttpOutcomeReader,
  HttpTransport,
  InternalApiReason,
  ServiceBaseUrls,
} from '@platform/internal-api';
import { Clock } from '@platform/kernel';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { RpcOutcomeKind, RetryAfterParser } from '@platform/primitives';
import { IdentityTestApp } from './utils/index.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('identity app', () => {
  jest.setTimeout(180_000);

  const app = new IdentityTestApp();

  beforeAll(async () => {
    await app.start();
  });

  afterAll(async () => {
    await app.stop();
  });

  it('gives every table with tenant rows on its shards row security or an exemption', async () => {
    await expect(app.shards().isolationGaps()).resolves.toEqual([]);
  });

  it('serves the app with healthy probes', async () => {
    const client = app.client();

    expect((await client.get('/health/live')).status).toBe(200);
    expect((await client.get('/health/ready')).status).toBe(200);
  });

  it('publishes the JWKS and answers the pipeline errors', async () => {
    const client = app.client();

    const jwks = await client.get('/v1/auth/jwks');
    expect(jwks.status).toBe(200);
    expect(jwks.headers.get('cache-control')).toBe('public, max-age=300');
    expect(jwks.body).toMatchObject({
      keys: [expect.objectContaining({ kty: 'EC', crv: 'P-256' })],
    });

    const access = await client.get('/v1/me/access');
    expect(access.status).toBe(401);
    expect(access.body).toMatchObject({
      code: PlatformErrorCode.AuthUnauthenticated,
    });

    const plainText = await client.post('/v1/auth/sign-in', {
      rawBody: 'x',
      headers: { 'content-type': 'text/plain' },
    });
    expect(plainText.status).toBe(415);

    const foreignOrigin = await client.post('/v1/auth/sign-in', {
      headers: { Origin: 'https://evil.test' },
    });
    expect(foreignOrigin.status).toBe(403);
    expect(foreignOrigin.body).toMatchObject({
      code: PlatformErrorCode.AuthOriginRejected,
    });
  });

  it('runs a signed internal RPC up to its handler, with and without a tenant', async () => {
    const env = app.env();
    const transport = transportFor(
      app.baseUrl(),
      String(env['INTERNAL_API_SHARED_SECRET']),
      app.get(Clock),
    );
    const input = { userId: app.ids.next().toString() };

    const withTenant = await transport.invoke(GetUserProfileRpc.id, input, {
      ...meta('profile-with-tenant', app.get(Clock)),
      tenantId: String(env['IDENTITY_DEFAULT_TENANT_ID']),
    });
    const withoutTenant = await transport.invoke(
      GetUserProfileRpc.id,
      input,
      meta('profile-without-tenant', app.get(Clock)),
    );

    expect(withTenant).toMatchObject({
      kind: RpcOutcomeKind.BusinessError,
      code: IdentityErrorCode.UserNotFound,
    });
    expect(withoutTenant).toMatchObject({
      kind: RpcOutcomeKind.BusinessError,
      code: IdentityErrorCode.UserNotFound,
    });
  });

  it('rejects an internal RPC signed with another secret', async () => {
    const forged = await transportFor(
      app.baseUrl(),
      'another-secret-of-the-identity-test',
      app.get(Clock),
    ).invoke(
      GetUserProfileRpc.id,
      { userId: app.ids.next().toString() },
      meta('profile-forged', app.get(Clock)),
    );

    expect(forged).toMatchObject({
      kind: RpcOutcomeKind.ProtocolViolation,
      reason: InternalApiReason.Unauthenticated,
    });
  });
});

function meta(
  key: string,
  clock: Clock,
): {
  idempotencyKey: string;
  deadline: number;
} {
  return {
    idempotencyKey: key,
    deadline: clock.now().getTime() + 20_000,
  };
}

/** HTTP transport of the internal API towards identity, signed with `secret`. */
function transportFor(
  baseUrl: string,
  secret: string,
  clock: Clock,
): HttpTransport {
  return new HttpTransport(
    new ServiceBaseUrls({ identity: baseUrl }),
    new HmacSigner(secret, clock),
    new HttpOutcomeReader(new RetryAfterParser(clock)),
    globalThis.fetch,
  );
}
