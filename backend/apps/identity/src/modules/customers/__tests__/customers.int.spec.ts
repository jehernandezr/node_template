import {
  ActivateTenantRpc,
  CreateTenantRpc,
  CustomerSignUpMode,
  CustomerStatus,
  IdentityErrorCode,
  TenantKind,
  TokenAudience,
} from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import type { HttpTestClient } from '@platform/http/test-utils';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import {
  AccessTokenClaimsReader,
  IdentityJourney,
  IdentityTestApp,
  type SessionTokensBody,
} from '../../../__tests__/utils/index.ts';
import { IdentityEmailTemplate } from '../../../shared/enums/identity-email-template.enum.ts';

const runtime = new ContainerRuntime(process.env);

const PASSWORD = ['Customer', 'pass', 'phrase', '2026'].join('-');
const CARLA = 'carla.customer@example.com';

runtime.describeIfAvailable('customers of a business over HTTP', () => {
  jest.setTimeout(180_000);

  const app = new IdentityTestApp();
  const olga = new IdentityJourney(app, 'olga.bakery@example.com');
  const bakery = { id: '', slug: 'bakery' };
  const florist = { id: '', slug: 'florist' };
  let ownerSession: SessionTokensBody;
  let nextIp = 10;

  const customerClient = (): HttpTestClient =>
    app.nativeClient(`198.51.100.${(nextIp += 1)}`);

  const ownerOf = async (tenantId: string): Promise<HttpTestClient> => {
    const switched = await olga
      .bearer(ownerSession.accessToken)
      .post('/v1/me/tenant-switch', { body: { tenantId } });
    IdentityJourney.expectStatus(switched, 200);
    return olga.bearer((switched.body as SessionTokensBody).accessToken);
  };

  const businessOf = async (slug: string): Promise<string> => {
    const tenantId = app.ids.next().toString();
    await app.internal().invoke(CreateTenantRpc, {
      tenantId,
      slug,
      name: slug,
      region: 'eu',
      kind: TenantKind.Organization,
      ownerUserId: IdentityJourney.userIdFrom(ownerSession.accessToken),
    });
    await app.internal().invoke(ActivateTenantRpc, { tenantId });
    return tenantId;
  };

  const signUp = (slug: string, email = CARLA) =>
    customerClient().post('/v1/customer/sign-up', {
      body: {
        tenant: slug,
        email,
        password: PASSWORD,
        displayName: 'Carla',
        locale: 'es-CO',
      },
    });

  const verified = async (slug: string, email = CARLA): Promise<void> => {
    IdentityJourney.expectStatus(await signUp(slug, email), 202);
    const token = app
      .mailer()
      .lastTo(email, IdentityEmailTemplate.EmailVerification)?.variables[
      'token'
    ];
    const confirmed = await customerClient().post(
      '/v1/customer/email-verifications/confirm',
      { body: { token } },
    );
    IdentityJourney.expectStatus(confirmed, 204);
  };

  const signIn = async (
    slug: string,
    email = CARLA,
  ): Promise<SessionTokensBody> => {
    const response = await customerClient().post('/v1/customer/sign-in', {
      body: { tenant: slug, email, password: PASSWORD },
    });
    IdentityJourney.expectStatus(response, 200);
    return response.body as SessionTokensBody;
  };

  beforeAll(async () => {
    await app.start();
    await olga.register();
    ownerSession = await olga.signInWithEmailCode();
    bakery.id = await businessOf(bakery.slug);
    florist.id = await businessOf(florist.slug);
  });

  afterAll(async () => {
    await app.stop();
  });

  it('gives the customer accounts row security on every shard', async () => {
    await expect(app.shards().isolationGaps()).resolves.toEqual([]);
  });

  it('refuses customer sign-up until the business opens it', async () => {
    const response = await signUp(bakery.slug);

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      code: IdentityErrorCode.CustomerSignUpClosed,
    });
  });

  it('lets the owner open customer sign-up in the tenant settings', async () => {
    const owner = await ownerOf(bakery.id);

    const opened = await owner.patch('/v1/tenant', {
      body: { customerSignUp: CustomerSignUpMode.Open },
    });
    const current = await owner.get('/v1/tenant');
    await (
      await ownerOf(florist.id)
    ).patch('/v1/tenant', {
      body: { customerSignUp: CustomerSignUpMode.Open },
    });

    expect(opened.status).toBe(200);
    expect(current.body).toMatchObject({
      id: bakery.id,
      customerSignUp: CustomerSignUpMode.Open,
    });
  });

  it('signs a customer up, verifies the email and opens a customer session at the business', async () => {
    await verified(bakery.slug);

    const tokens = await signIn(bakery.slug);
    const claims = AccessTokenClaimsReader.read(tokens.accessToken);
    const me = await app
      .client()
      .withHeaders({ Authorization: `Bearer ${tokens.accessToken}` })
      .get('/v1/customer/me');

    expect(claims).toMatchObject({
      aud: TokenAudience.Customer,
      tid: bakery.id,
      htid: bakery.id,
      roles: [],
      proles: [],
    });
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({
      id: claims['sub'],
      tenantId: bakery.id,
      email: CARLA,
      status: CustomerStatus.Active,
    });
    await expect(
      app
        .shards()
        .shardsWith(
          `SELECT id FROM customer_accounts WHERE id = '${String(claims['sub'])}'`,
        ),
    ).resolves.toEqual([await app.shards().shardOfTenant(bakery.id)]);
  });

  it('refreshes and closes a customer session through the auth routes', async () => {
    const tokens = await signIn(bakery.slug);

    const refreshed = await customerClient().post('/v1/auth/refresh', {
      body: { sessionToken: tokens.sessionToken },
    });
    const rotated = refreshed.body as SessionTokensBody;
    const signedOut = await customerClient().post('/v1/auth/sign-out', {
      body: { sessionToken: rotated.sessionToken },
    });
    const afterSignOut = await customerClient().post('/v1/auth/refresh', {
      body: { sessionToken: rotated.sessionToken },
    });

    expect(refreshed.status).toBe(200);
    expect(AccessTokenClaimsReader.read(rotated.accessToken)).toMatchObject({
      aud: TokenAudience.Customer,
      tid: bakery.id,
    });
    expect(signedOut.status).toBe(204);
    expect(afterSignOut.body).toMatchObject({
      code: IdentityErrorCode.SessionRevoked,
    });
  });

  it('keeps the same email as a separate customer at another business', async () => {
    await verified(florist.slug);

    const atBakery = await signIn(bakery.slug);
    const atFlorist = await signIn(florist.slug);

    expect(AccessTokenClaimsReader.read(atFlorist.accessToken)).toMatchObject({
      tid: florist.id,
    });
    expect(AccessTokenClaimsReader.read(atFlorist.accessToken)['sub']).not.toBe(
      AccessTokenClaimsReader.read(atBakery.accessToken)['sub'],
    );
  });

  it('keeps customer tokens out of staff routes and staff tokens out of customer routes', async () => {
    const customer = await signIn(bakery.slug);
    const staff = await ownerOf(bakery.id);

    const asCustomer = await app
      .client()
      .withHeaders({ Authorization: `Bearer ${customer.accessToken}` })
      .get('/v1/tenant');
    const asStaff = await staff.get('/v1/customer/me');

    expect(asCustomer.status).toBe(401);
    expect(asStaff.status).toBe(401);
    expect(asStaff.body).toMatchObject({
      code: PlatformErrorCode.AuthUnauthenticated,
    });
  });

  it('answers a wrong password like an unknown customer', async () => {
    const wrong = await customerClient().post('/v1/customer/sign-in', {
      body: { tenant: bakery.slug, email: CARLA, password: 'not-the-password' },
    });
    const unknown = await customerClient().post('/v1/customer/sign-in', {
      body: {
        tenant: bakery.slug,
        email: 'nobody@example.com',
        password: PASSWORD,
      },
    });

    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
    });
  });

  it('lists the customers of each business to its staff only', async () => {
    await verified(florist.slug, 'dora.customer@example.com');

    const atBakery = await (await ownerOf(bakery.id)).get('/v1/customers');
    const atFlorist = await (
      await ownerOf(florist.id)
    ).get('/v1/customers?limit=1');

    expect(atBakery.status).toBe(200);
    expect(atBakery.body).toMatchObject({
      items: [{ email: CARLA, tenantId: bakery.id }],
      nextCursor: null,
    });
    expect(atFlorist.body).toMatchObject({
      items: [{ email: 'dora.customer@example.com', tenantId: florist.id }],
      nextCursor: expect.any(String),
    });
  });
});
