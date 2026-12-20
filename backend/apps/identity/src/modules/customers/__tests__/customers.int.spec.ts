import {
  ActivateTenantRpc,
  CreateTenantRpc,
  CustomerGrantSubject,
  CustomerGuestMode,
  CustomerSignUpMode,
  CustomerStatus,
  GetCustomerPermissionsRpc,
  IdentityErrorCode,
  IdentityEvent,
  SocialProvider,
  TenantKind,
  TokenAudience,
} from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import type { HttpTestClient } from '@platform/http/test-utils';
import { DurationMs } from '@platform/kernel';
import { ContainerRuntime, FixedClock } from '@platform/kernel/test-utils';
import {
  AccessTokenClaimsReader,
  IdentityJourney,
  IdentityTestApp,
  type SessionTokensBody,
} from '../../../__tests__/utils/index.ts';
import { IdentityEmailTemplate } from '../../../shared/enums/identity-email-template.enum.ts';
import { MemoryIdentitySmsSender } from '../../alerts/index.ts';
import { CustomerLoginJoin } from '../domain/customer-login-join.ts';
import { CustomerGuestRetention } from '../ports/customer-guest-retention.ts';
import { CustomerLoginDirectory } from '../ports/customer-login-directory.ts';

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
    password = PASSWORD,
  ): Promise<SessionTokensBody> => {
    const response = await customerClient().post('/v1/customer/sign-in', {
      body: { tenant: slug, email, password },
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

  it('lets the staff give customers permissions from a catalog, rule sets and groups', async () => {
    const owner = await ownerOf(bakery.id);
    const tokens = await signIn(bakery.slug);
    const carla = String(
      AccessTokenClaimsReader.read(tokens.accessToken)['sub'],
    );
    const asCarla = app
      .client()
      .withHeaders({ Authorization: `Bearer ${tokens.accessToken}` });
    for (const key of ['orders:place', 'orders:read', 'catering:order']) {
      IdentityJourney.expectStatus(
        await owner.put(`/v1/customer-access/permissions/${key}`, {
          body: { description: key },
        }),
        200,
      );
    }
    const shopper = await owner.post('/v1/customer-access/rule-sets', {
      body: { name: 'Shopper', permissions: ['orders:read', 'orders:place'] },
    });
    const everyone = await owner.post('/v1/customer-access/groups', {
      body: { name: 'Everyone', everyCustomer: true },
    });
    const vip = await owner.post('/v1/customer-access/groups', {
      body: { name: 'VIP', everyCustomer: false },
    });
    const vipId = (vip.body as { id: string }).id;
    await owner.post('/v1/customer-access/grants', {
      body: {
        subject: CustomerGrantSubject.Group,
        subjectId: (everyone.body as { id: string }).id,
        ruleSetId: (shopper.body as { id: string }).id,
      },
    });
    await owner.post('/v1/customer-access/grants', {
      body: {
        subject: CustomerGrantSubject.Group,
        subjectId: vipId,
        permission: 'catering:order',
      },
    });
    const before = await asCarla.get('/v1/customer/me/access');
    const added = await owner.put(
      `/v1/customer-access/groups/${vipId}/members/${carla}`,
      { body: { expiresAt: '2099-01-01T00:00:00.000Z' } },
    );
    const after = await asCarla.get('/v1/customer/me/access');
    const explained = await owner.get(`/v1/customers/${carla}/access`);

    expect(shopper.status).toBe(201);
    expect(before.body).toEqual({
      permissions: ['orders:place', 'orders:read'],
    });
    expect(added.status).toBe(204);
    expect(after.body).toEqual({
      permissions: ['catering:order', 'orders:place', 'orders:read'],
    });
    expect(explained.body).toMatchObject({
      customerId: carla,
      groupIds: expect.arrayContaining([vipId]),
    });
    expect((explained.body as { grants: unknown[] }).grants).toHaveLength(2);
  });

  it('answers other services with the permissions of a customer through the internal API', async () => {
    const tokens = await signIn(bakery.slug);
    const carla = String(
      AccessTokenClaimsReader.read(tokens.accessToken)['sub'],
    );

    const atBakery = await app.internal().invoke(GetCustomerPermissionsRpc, {
      tenantId: bakery.id,
      customerId: carla,
    });
    const atFlorist = await app.internal().invoke(GetCustomerPermissionsRpc, {
      tenantId: florist.id,
      customerId: carla,
    });

    expect(atBakery).toMatchObject({
      value: { permissions: ['catering:order', 'orders:place', 'orders:read'] },
    });
    expect(atFlorist).toMatchObject({ value: { permissions: [] } });
  });

  it('keeps a permission that is still used and takes back the grants of a deleted rule set', async () => {
    const owner = await ownerOf(bakery.id);
    const rules = await owner.get('/v1/customer-access/rule-sets');
    const shopperId = (rules.body as { items: { id: string }[] }).items[0]?.id;

    const inUse = await owner.delete(
      '/v1/customer-access/permissions/orders:read',
    );
    const deleted = await owner.delete(
      `/v1/customer-access/rule-sets/${shopperId}`,
    );
    const removed = await owner.delete(
      '/v1/customer-access/permissions/orders:read',
    );
    const tokens = await signIn(bakery.slug);
    const access = await app
      .client()
      .withHeaders({ Authorization: `Bearer ${tokens.accessToken}` })
      .get('/v1/customer/me/access');

    expect(inUse.body).toMatchObject({
      code: IdentityErrorCode.CustomerAccessPermissionInUse,
    });
    expect([deleted.status, removed.status]).toEqual([204, 204]);
    expect(access.body).toEqual({ permissions: ['catering:order'] });
  });

  it('keeps the customer access rules of a business out of reach of the other business staff', async () => {
    const atFlorist = await (
      await ownerOf(florist.id)
    ).get('/v1/customer-access/groups');

    expect(atFlorist.body).toEqual({ items: [] });
  });

  it('joins the customer accounts at two businesses under one login and switches between them', async () => {
    const atBakery = await signIn(bakery.slug);
    const customer = app.client().withHeaders({
      Authorization: `Bearer ${atBakery.accessToken}`,
    });

    const wrong = await customer.post('/v1/customer/links', {
      body: { tenant: florist.slug, password: 'not-the-password' },
    });
    const linked = await customer.post('/v1/customer/links', {
      body: { tenant: florist.slug, password: PASSWORD },
    });
    const listed = await customer.get('/v1/customer/links');
    const switched = await customer.post('/v1/customer/switch', {
      body: { tenantId: florist.id },
    });

    expect(wrong.body).toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
    });
    expect(linked.status).toBe(200);
    expect(listed.body).toEqual(linked.body);
    expect(listed.body).toMatchObject({
      items: [
        { tenantId: bakery.id, tenantSlug: bakery.slug, current: true },
        { tenantId: florist.id, tenantSlug: florist.slug, current: false },
      ],
    });
    IdentityJourney.expectStatus(switched, 200);
    expect(
      AccessTokenClaimsReader.read(
        (switched.body as SessionTokensBody).accessToken,
      ),
    ).toMatchObject({ aud: TokenAudience.Customer, tid: florist.id });
  });

  it('changes the password on every account of the login', async () => {
    const newPassword = ['Joined', 'login', 'phrase', '2027'].join('-');
    const atFlorist = await signIn(florist.slug);

    const changed = await app
      .client()
      .withHeaders({ Authorization: `Bearer ${atFlorist.accessToken}` })
      .post('/v1/customer/me/password', {
        body: { currentPassword: PASSWORD, newPassword },
      });

    expect(changed.status).toBe(204);
    await expect(
      signIn(bakery.slug, CARLA, newPassword),
    ).resolves.toMatchObject({ accessToken: expect.any(String) });
    await expect(
      signIn(florist.slug, CARLA, newPassword),
    ).resolves.toMatchObject({ accessToken: expect.any(String) });

    const unlinked = await app
      .client()
      .withHeaders({ Authorization: `Bearer ${atFlorist.accessToken}` })
      .delete(`/v1/customer/links/${bakery.id}`);
    expect(unlinked.body).toEqual({ items: [] });
  });

  it('serializes joins to one login in the catalog and holds its cap', async () => {
    const directory = app.get(CustomerLoginDirectory);
    const ref = () => ({
      customerId: app.ids.next().toString(),
      tenantId: bakery.id,
    });
    const holder = ref();
    const joiners = [ref(), ref(), ref()];
    const at = new FixedClock().now();

    const outcomes = await Promise.all(
      joiners.map((joiner) =>
        directory.join({
          newLoginId: app.ids.next().toString(),
          holder,
          joiner,
          at,
          maxAccounts: 3,
        }),
      ),
    );
    const loginId = await directory.loginOf(holder.customerId);

    expect(outcomes.filter((o) => o === CustomerLoginJoin.Joined)).toHaveLength(
      2,
    );
    expect(outcomes).toContain(CustomerLoginJoin.Full);
    expect(await directory.members(loginId ?? '')).toHaveLength(3);
  });

  describe('guests', () => {
    const GINA = 'gina.guest@example.com';

    const startGuest = (slug: string) =>
      customerClient().post('/v1/customer/guest-sessions', {
        body: {
          tenant: slug,
          email: GINA,
          displayName: 'Gina',
          locale: 'es-CO',
        },
      });

    const refresh = (sessionToken: string) =>
      customerClient().post('/v1/auth/refresh', { body: { sessionToken } });

    it('refuses a guest until the business opens guests, and the owner opens them', async () => {
      const refused = await startGuest(bakery.slug);
      const owner = await ownerOf(bakery.id);

      const opened = await owner.patch('/v1/tenant', {
        body: { customerGuests: CustomerGuestMode.Open },
      });

      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({
        code: IdentityErrorCode.CustomerGuestsClosed,
      });
      expect(opened.status).toBe(200);
      expect(opened.body).toMatchObject({
        customerGuests: CustomerGuestMode.Open,
      });
    });

    it('opens a guest session that passes no customer route meant for accounts, then hands the guests to the account that verifies the email', async () => {
      const first = await startGuest(bakery.slug);
      const second = await startGuest(bakery.slug);
      IdentityJourney.expectStatus(first, 200);
      IdentityJourney.expectStatus(second, 200);
      const guest = first.body as SessionTokensBody;
      const claims = AccessTokenClaimsReader.read(guest.accessToken);
      const guestIds = [first, second].map(
        (response) =>
          AccessTokenClaimsReader.read(
            (response.body as SessionTokensBody).accessToken,
          ).sub,
      );
      const asGuest = app
        .client()
        .withHeaders({ Authorization: `Bearer ${guest.accessToken}` });

      const profile = await asGuest.get('/v1/customer/me');
      const claim = await asGuest.post('/v1/customer/me/guest-claims');
      const refreshed = await refresh(guest.sessionToken ?? '');

      expect(claims).toMatchObject({
        aud: TokenAudience.Customer,
        tid: bakery.id,
        amr: ['guest'],
      });
      expect(new Set(guestIds).size).toBe(2);
      expect(profile.status).toBe(403);
      expect(claim.status).toBe(403);
      IdentityJourney.expectStatus(refreshed, 200);

      await verified(bakery.slug, GINA);

      for (const guestId of guestIds) {
        await expect(
          app
            .shards()
            .shardsWith(
              `SELECT 1 FROM outbox WHERE envelope->>'type' = '${IdentityEvent.CustomerGuestClaimed}' AND envelope->'data'->>'guestId' = '${guestId}'`,
            ),
        ).resolves.toHaveLength(1);
        await expect(
          app
            .shards()
            .shardsWith(
              `SELECT 1 FROM customer_accounts WHERE id = '${guestId}' AND status = '${CustomerStatus.Claimed}' AND claimed_by IS NOT NULL`,
            ),
        ).resolves.toHaveLength(1);
      }
      const afterClaim = await refresh(
        (refreshed.body as SessionTokensBody).sessionToken ?? '',
      );
      expect(afterClaim.body).toMatchObject({
        code: IdentityErrorCode.SessionRevoked,
      });

      const account = await signIn(bakery.slug, GINA);
      const again = await app
        .client()
        .withHeaders({ Authorization: `Bearer ${account.accessToken}` })
        .post('/v1/customer/me/guest-claims');
      expect(again.status).toBe(200);
      expect(again.body).toEqual({ guestIds: [] });
    });

    it('erases the email and name of the guests nobody claimed once the business retention passes', async () => {
      const owner = await ownerOf(bakery.id);
      const kept = await owner.patch('/v1/tenant', {
        body: { customerGuestRetentionDays: 30 },
      });
      const started = await customerClient().post(
        '/v1/customer/guest-sessions',
        {
          body: {
            tenant: bakery.slug,
            email: 'gus.guest@example.com',
            displayName: 'Gus',
            locale: 'es-CO',
          },
        },
      );
      IdentityJourney.expectStatus(started, 200);
      const guestId = AccessTokenClaimsReader.read(
        (started.body as SessionTokensBody).accessToken,
      ).sub;
      const retention = app.get(CustomerGuestRetention);
      const erasedRow = `SELECT 1 FROM customer_accounts WHERE id = '${guestId}' AND email = '${guestId}@erased.invalid' AND display_name = '-' AND erased_at IS NOT NULL`;

      const shard = await app.shards().shardOfTenant(bakery.id);
      const [row] = await app.shards().rowsIn<{
        created_at: Date;
      }>(shard, `SELECT created_at FROM customer_accounts WHERE id = '${guestId}'`);
      const createdAt = new Date(row?.created_at ?? 0).getTime();

      await retention.eraseUnclaimed(
        [{ tenantId: bakery.id, days: 30 }],
        new Date(createdAt + 29 * DurationMs.Day),
      );
      const early = await app.shards().shardsWith(erasedRow);
      await retention.eraseUnclaimed(
        [{ tenantId: bakery.id, days: 30 }],
        new Date(createdAt + 31 * DurationMs.Day),
      );
      const late = await app.shards().shardsWith(erasedRow);
      const registered = await app
        .shards()
        .shardsWith(
          `SELECT 1 FROM customer_accounts WHERE email LIKE '%@erased.invalid' AND status <> '${CustomerStatus.Guest}'`,
        );

      expect(kept.status).toBe(200);
      expect(kept.body).toMatchObject({ customerGuestRetentionDays: 30 });
      expect(early).toHaveLength(0);
      expect(late).toHaveLength(1);
      expect(registered).toHaveLength(0);
    });
  });

  describe('phones', () => {
    const PIA = 'pia.phone@example.com';
    const PHONE = '+573001234567';

    const codeSentTo = (phone: string): string =>
      app.get(MemoryIdentitySmsSender).lastTo(phone)?.code ?? '';

    it('verifies a phone of a signed-in customer, then signs in with a code sent to it', async () => {
      await verified(bakery.slug, PIA);
      const session = await signIn(bakery.slug, PIA);
      const asPia = app
        .client()
        .withHeaders({ Authorization: `Bearer ${session.accessToken}` });

      const started = await asPia.post('/v1/customer/me/phone-verifications', {
        body: { phone: PHONE },
      });
      const wrong = await asPia.post(
        '/v1/customer/me/phone-verifications/confirm',
        {
          body: { code: codeSentTo(PHONE) === '000000' ? '111111' : '000000' },
        },
      );
      const confirmed = await asPia.post(
        '/v1/customer/me/phone-verifications/confirm',
        { body: { code: codeSentTo(PHONE) } },
      );
      const unknown = await customerClient().post(
        '/v1/customer/sign-in-codes',
        {
          body: { tenant: bakery.slug, phone: '+573009999999' },
        },
      );
      const requested = await customerClient().post(
        '/v1/customer/sign-in-codes',
        { body: { tenant: bakery.slug, phone: PHONE } },
      );
      const signedIn = await customerClient().post(
        '/v1/customer/sign-in-codes/verify',
        {
          body: { tenant: bakery.slug, phone: PHONE, code: codeSentTo(PHONE) },
        },
      );

      expect(started.status).toBe(202);
      expect(wrong.status).toBe(400);
      expect(wrong.body).toMatchObject({
        code: IdentityErrorCode.CustomerPhoneCodeInvalid,
      });
      expect(confirmed.status).toBe(200);
      expect(confirmed.body).toMatchObject({ email: PIA, phone: PHONE });
      expect(unknown.status).toBe(202);
      expect(requested.status).toBe(202);
      expect(signedIn.status).toBe(200);
      expect(
        AccessTokenClaimsReader.read(
          (signedIn.body as SessionTokensBody).accessToken,
        ),
      ).toMatchObject({
        aud: TokenAudience.Customer,
        tid: bakery.id,
        amr: ['sms'],
      });
    });

    it('refuses a first password to an account that has one, even after an SMS sign-in', async () => {
      const signedIn = await customerClient().post(
        '/v1/customer/sign-in-codes',
        { body: { tenant: bakery.slug, phone: PHONE } },
      );
      const session = await customerClient().post(
        '/v1/customer/sign-in-codes/verify',
        {
          body: { tenant: bakery.slug, phone: PHONE, code: codeSentTo(PHONE) },
        },
      );

      const response = await app
        .client()
        .withHeaders({
          Authorization: `Bearer ${(session.body as SessionTokensBody).accessToken}`,
        })
        .post('/v1/customer/me/first-password', {
          body: { newPassword: 'a-new-strong-password' },
        });

      expect(signedIn.status).toBe(202);
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({
        code: IdentityErrorCode.CustomerPasswordAlreadySet,
      });
    });

    it('refuses a sign-in code that was never sent as invalid credentials', async () => {
      const response = await customerClient().post(
        '/v1/customer/sign-in-codes/verify',
        { body: { tenant: bakery.slug, phone: PHONE, code: '123456' } },
      );

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({
        code: IdentityErrorCode.AuthInvalidCredentials,
      });
    });

    it('keeps the phone to one account of the business', async () => {
      const other = 'otto.phone@example.com';
      await verified(bakery.slug, other);
      const session = await signIn(bakery.slug, other);
      const asOtto = app
        .client()
        .withHeaders({ Authorization: `Bearer ${session.accessToken}` });

      await asOtto.post('/v1/customer/me/phone-verifications', {
        body: { phone: PHONE },
      });
      const taken = await asOtto.post(
        '/v1/customer/me/phone-verifications/confirm',
        { body: { code: codeSentTo(PHONE) } },
      );

      expect(taken.status).toBe(409);
      expect(taken.body).toMatchObject({
        code: IdentityErrorCode.CustomerPhoneTaken,
      });
    });
  });

  describe('social sign-in', () => {
    it('answers that a provider without client ids is unavailable', async () => {
      const response = await customerClient().post(
        '/v1/customer/social-sign-in',
        {
          body: {
            tenant: bakery.slug,
            provider: SocialProvider.Google,
            idToken: 'header.claims.signature',
            nonce: 'n'.repeat(32),
            locale: 'es-CO',
          },
        },
      );

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        code: IdentityErrorCode.CustomerSocialProviderUnavailable,
      });
    });

    it('lists no provider accounts for a customer that never linked one', async () => {
      const session = await signIn(bakery.slug, 'pia.phone@example.com');

      const listed = await app
        .client()
        .withHeaders({ Authorization: `Bearer ${session.accessToken}` })
        .get('/v1/customer/me/social-identities');

      expect(listed.status).toBe(200);
      expect(listed.body).toEqual({ items: [] });
    });
  });
});
