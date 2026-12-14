import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { AccessTokenBuilder } from '../../__tests__/utils/access-token-builder.ts';
import { AuthMethodReference, TokenAudience } from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import { ActorType } from '@platform/observability';
import type { ServiceAccountActor, UserActor } from '../actor.ts';
import { ActingMember } from '../acting-member.ts';
import { ActingUser } from '../acting-user.ts';

const ids = new SequentialIdGenerator();

const USER_ID = AccessTokenBuilder.USER_ID;
const ACTIVE_TENANT = AccessTokenBuilder.TENANT_ID;
const HOME_TENANT = AccessTokenBuilder.HOME_TENANT_ID;
const SERVICE_ACCOUNT_ID = ids.next().toString();

const user: UserActor = {
  kind: ActorType.User,
  userId: USER_ID,
  tenantId: ACTIVE_TENANT,
  homeTenantId: HOME_TENANT,
  sessionId: AccessTokenBuilder.SESSION_ID,
  audience: TokenAudience.Api,
  authMethods: [AuthMethodReference.Password],
  authTime: 1_700_000_000,
  roles: [],
  platformRoles: [],
  permissionVersion: '1.1',
  region: 'us',
  sessionExpiresAt: 1_700_028_800,
  tokenId: AccessTokenBuilder.TOKEN_ID,
};

const serviceAccount: ServiceAccountActor = {
  kind: ActorType.ServiceAccount,
  serviceAccountId: SERVICE_ACCOUNT_ID,
  apiKeyId: ids.next().toString(),
  tenantId: ACTIVE_TENANT,
  permissions: [],
};

const unauthenticated = { code: PlatformErrorCode.AuthUnauthenticated };

describe('ActingMember', () => {
  it('takes the active tenant and the home tenant of a person', () => {
    const member = ActingMember.of(user);

    expect(member).toEqual({
      tenantId: ACTIVE_TENANT,
      ref: { userId: USER_ID, homeTenantId: HOME_TENANT },
      person: true,
    });
  });

  it('makes a service account the author with its own id and its key tenant as home', () => {
    const member = ActingMember.of(serviceAccount);

    expect(member).toEqual({
      tenantId: ACTIVE_TENANT,
      ref: { userId: SERVICE_ACCOUNT_ID, homeTenantId: ACTIVE_TENANT },
      person: false,
    });
  });

  it('rejects the system as unauthenticated', () => {
    expect(() =>
      ActingMember.of({ kind: ActorType.System, name: 'scheduler' }),
    ).toThrow(expect.objectContaining(unauthenticated));
  });

  it('rejects a route without an actor as unauthenticated', () => {
    expect(() => ActingMember.of(null)).toThrow(
      expect.objectContaining(unauthenticated),
    );
  });
});

describe('ActingUser', () => {
  it('returns the user actor of a session', () => {
    expect(ActingUser.of(user)).toBe(user);
  });

  it('gives the user and their home tenant, not the active one', () => {
    expect(ActingUser.refOf(user)).toEqual({
      userId: USER_ID,
      homeTenantId: HOME_TENANT,
    });
  });

  it('rejects a service account, which has no user session', () => {
    expect(() => ActingUser.refOf(serviceAccount)).toThrow(
      expect.objectContaining(unauthenticated),
    );
  });

  it('rejects a route without an actor', () => {
    expect(() => ActingUser.of(null)).toThrow(
      expect.objectContaining(unauthenticated),
    );
  });
});
