import {
  AccessKind,
  type RouteDefinition,
  PlatformErrorCode,
} from '@contracts/platform';
import {
  ActivateTenantRpc,
  CreateTenantRpc,
  identityContract,
  IdentityErrorCode,
  PlatformRole,
  TenantKind,
  TenantRole,
  TokenAudience,
} from '@contracts/identity';

import { ContainerRuntime } from '@platform/kernel/test-utils';
import type { IdGenerator } from '@platform/kernel';
import type { HttpTestClient } from '@platform/http/test-utils';
import {
  AccessMatrix,
  AccessTokenClaimsReader,
  IdentityTestApp,
} from './utils/index.ts';
import { UserAccessRepository } from '../modules/access/ports/user-access.repository.ts';
import { SystemRolePermissions } from '../shared/constants/system-roles.constants.ts';
import { IdentityJourney, type SessionTokensBody } from './utils/index.ts';

const runtime = new ContainerRuntime(process.env);

const ROUTES: readonly RouteDefinition[] = Object.values(
  identityContract.routes,
);
const AUTHENTICATED = ROUTES.filter(
  (route) => route.access.kind === AccessKind.Authenticated,
);
/** Routes only a customer of a business reaches. */
const CUSTOMER_ONLY = ROUTES.filter(
  (route) => route.access.kind === AccessKind.Customer,
);
/** Routes that ask for a permission a member of the shared tenant does not have. */
const BEYOND_MEMBER = AUTHENTICATED.filter((route) =>
  (route.access.permissions ?? []).some(
    (permission) =>
      !SystemRolePermissions[TenantRole.Member].some(
        (granted) => granted === permission,
      ),
  ),
);
/** Routes only a platform role reaches. */
const PLATFORM_ONLY = AUTHENTICATED.filter(
  (route) => (route.access.platformRoles ?? []).length > 0,
);
const WITH_STEP_UP = AUTHENTICATED.filter(
  (route) =>
    route.access.mfaMaxAgeMinutes !== undefined &&
    (route.access.permissions ?? []).length === 0 &&
    !PLATFORM_ONLY.includes(route),
);

/** Those that also ask for permissions, all within reach of the owner of a tenant. */
const WITH_STEP_UP_AND_PERMISSION = AUTHENTICATED.filter(
  (route) =>
    route.access.mfaMaxAgeMinutes !== undefined &&
    (route.access.permissions ?? []).length > 0 &&
    (route.access.permissions ?? []).every((permission) =>
      SystemRolePermissions[TenantRole.Owner].some(
        (granted) => granted === permission,
      ),
    ),
);

/** The route with its parameters replaced by valid ids that do not exist. */
function pathOf(ids: IdGenerator, route: RouteDefinition): string {
  return route.path.replace(/\{[^}]+\}/g, () => ids.next().toString());
}

function send(
  ids: IdGenerator,
  client: HttpTestClient,
  route: RouteDefinition,
): ReturnType<HttpTestClient['send']> {
  return client.send(route.method, pathOf(ids, route), {});
}

runtime.describeIfAvailable('identity access matrix', () => {
  jest.setTimeout(180_000);

  const app = new IdentityTestApp();
  const member = new IdentityJourney(app, 'mario.member@example.com');
  let withMfa: SessionTokensBody;
  let withoutMfa: SessionTokensBody;
  let ownerWithoutMfa: string;

  beforeAll(async () => {
    await app.start();
    await member.register();
    withMfa = await member.signInWithEmailCode();
    const recognized = await member.signInFromDevice(
      IdentityJourney.deviceIdFrom(withMfa.accessToken),
    );
    withoutMfa = (recognized.body as { tokens: SessionTokensBody }).tokens;
    const tenantId = app.ids.next().toString();
    await app.internal().invoke(CreateTenantRpc, {
      tenantId,
      slug: 'matrix',
      name: 'Matrix',
      region: 'eu',
      kind: TenantKind.Organization,
      ownerUserId: IdentityJourney.userIdFrom(withMfa.accessToken),
    });
    await app.internal().invoke(ActivateTenantRpc, { tenantId });
    const switched = await member
      .bearer(withoutMfa.accessToken)
      .post('/v1/me/tenant-switch', { body: { tenantId } });
    ownerWithoutMfa = (switched.body as SessionTokensBody).accessToken;
  });

  afterAll(async () => {
    await app.stop();
  });

  it('has no public route outside the approved list', () => {
    const publicRoutes = ROUTES.filter(
      (route) => route.access.kind === AccessKind.Public,
    ).map((route) => route.id);

    expect([...publicRoutes].sort()).toEqual(
      [...AccessMatrix.APPROVED_PUBLIC_ROUTES].sort(),
    );
  });

  it.each(AUTHENTICATED.map((route) => [route.id, route]))(
    '%s rejects a request without a token',
    async (_, route) => {
      const response = await send(app.ids, member.web(), route);

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({
        code: PlatformErrorCode.AuthUnauthenticated,
      });
    },
  );

  it.each(CUSTOMER_ONLY.map((route) => [route.id, route]))(
    '%s rejects a request without a token and a staff token',
    async (_, route) => {
      const anonymous = await send(app.ids, member.web(), route);
      const staff = await send(
        app.ids,
        member.bearer(withMfa.accessToken),
        route,
      );

      expect([anonymous.status, staff.status]).toEqual([401, 401]);
      expect(staff.body).toMatchObject({
        code: PlatformErrorCode.AuthUnauthenticated,
      });
    },
  );

  it.each(BEYOND_MEMBER.map((route) => [route.id, route]))(
    '%s rejects a member without the permission',
    async (_, route) => {
      const response = await send(
        app.ids,
        member.bearer(withMfa.accessToken),
        route,
      );

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: PlatformErrorCode.AuthForbidden,
      });
    },
  );

  it.each(WITH_STEP_UP.map((route) => [route.id, route]))(
    '%s asks for step-up when the session has no recent second factor',
    async (_, route) => {
      const response = await send(
        app.ids,
        member.bearer(withoutMfa.accessToken),
        route,
      );

      expect(response.body).toMatchObject({
        code: IdentityErrorCode.MfaStepUpRequired,
      });
    },
  );

  it.each(PLATFORM_ONLY.map((route) => [route.id, route]))(
    '%s rejects a user without a platform role',
    async (_, route) => {
      const response = await send(
        app.ids,
        member.bearer(withMfa.accessToken),
        route,
      );

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: PlatformErrorCode.AuthForbidden,
      });
    },
  );

  it('issues a backoffice token that only the backoffice audience accepts', async () => {
    const staff = new IdentityJourney(app, 'sofia.support@example.com');
    await staff.register();
    const first = await staff.signInWithEmailCode();
    const claims = AccessTokenClaimsReader.read(first.accessToken);
    await app
      .get(UserAccessRepository)
      .forUser({
        userId: String(claims['sub']),
        homeTenantId: String(claims['htid']),
      })
      .grantPlatformRole(String(claims['sub']), PlatformRole.Support);
    const refreshed = await staff.native().post('/v1/auth/refresh', {
      body: { sessionToken: first.sessionToken },
    });
    const session = refreshed.body as { accessToken: string };

    const issued = await staff
      .bearer(session.accessToken)
      .post('/v1/auth/backoffice-token', {});
    const token = (issued.body as { accessToken: string }).accessToken;
    const rejected = await staff.bearer(token).get('/v1/me/access');

    expect(issued.status).toBe(201);
    expect(AccessTokenClaimsReader.read(token)).toMatchObject({
      aud: TokenAudience.Backoffice,
      proles: [PlatformRole.Support],
    });
    expect(rejected.status).toBe(401);
  });

  it('covers routes that ask for a permission and a recent second factor', () => {
    expect(WITH_STEP_UP_AND_PERMISSION.length).toBeGreaterThan(0);
  });

  it.each(WITH_STEP_UP_AND_PERMISSION.map((route) => [route.id, route]))(
    '%s asks the owner for step-up when the session has no recent second factor',
    async (_, route) => {
      const response = await send(
        app.ids,
        member.bearer(ownerWithoutMfa),
        route,
      );

      expect(response.body).toMatchObject({
        code: IdentityErrorCode.MfaStepUpRequired,
      });
    },
  );
});
