import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { AccessTokenBuilder } from '../../__tests__/utils/access-token-builder.ts';
import { TokenAudience, AuthMethodReference } from '@contracts/identity';
import { ActorType } from '@platform/observability';
import type {
  Actor,
  ServiceAccountActor,
  SystemActor,
  UserActor,
} from '../actor.ts';
import { ActorGuards } from '../actor-guards.ts';

const ids = new SequentialIdGenerator();

/** `jti` of the test access token. */
const JTI = AccessTokenBuilder.TOKEN_ID;

const user: UserActor = {
  kind: ActorType.User,
  userId: AccessTokenBuilder.USER_ID,
  tenantId: AccessTokenBuilder.TENANT_ID,
  homeTenantId: AccessTokenBuilder.TENANT_ID,
  sessionId: AccessTokenBuilder.SESSION_ID,
  audience: TokenAudience.Api,
  authMethods: [AuthMethodReference.Password],
  authTime: 1_700_000_000,
  roles: [],
  platformRoles: [],
  permissionVersion: '1.1',
  region: 'us',
  sessionExpiresAt: 1_700_028_800,
  tokenId: JTI,
};

const serviceAccount: ServiceAccountActor = {
  kind: ActorType.ServiceAccount,
  serviceAccountId: ids.next().toString(),
  apiKeyId: ids.next().toString(),
  tenantId: AccessTokenBuilder.TENANT_ID,
  permissions: [],
};

const system: SystemActor = { kind: ActorType.System, name: 'scheduler' };

describe('ActorGuards', () => {
  it.each<[string, Actor, boolean, boolean, boolean]>([
    ['a user', user, true, false, false],
    ['a service account', serviceAccount, false, true, false],
    ['the system', system, false, false, true],
  ])('recognises %s', (_name, actor, isUser, isServiceAccount, isSystem) => {
    expect(ActorGuards.isUser(actor)).toBe(isUser);
    expect(ActorGuards.isServiceAccount(actor)).toBe(isServiceAccount);
    expect(ActorGuards.isSystem(actor)).toBe(isSystem);
  });
});
