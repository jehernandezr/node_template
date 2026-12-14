import {
  FeatureFlag,
  GetUserAccessRpc,
  IdentityErrorCode,
  Permission,
  PlanFeature,
  type GetUserAccessInput,
  type UserAccess,
} from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { InternalAccessGrantSource } from '../internal-access-grant-source.ts';

const testIds = new SequentialIdGenerator();

const TENANT = testIds.next().toString();
const MEMBER = testIds.next().toString();
const STRANGER = testIds.next().toString();

/** Fake identity: knows the access of a single tenant member. */
class StubUserAccessHandler extends RpcHandler<typeof GetUserAccessRpc> {
  override async handle(
    input: GetUserAccessInput,
  ): Promise<HandlerResult<UserAccess>> {
    if (input.userId !== MEMBER || input.tenantId !== TENANT) {
      return {
        outcome: RpcOutcome.businessError(IdentityErrorCode.UserNotFound),
      };
    }
    return {
      outcome: RpcOutcome.success({
        permissions: [Permission.TasksRead],
        roles: ['member'],
        permissionVersion: '3.7',
        platformRoles: [],
        features: [PlanFeature.AdvancedReports],
        flags: [FeatureFlag.NewReports],
      }),
    };
  }
}

describe('InternalAccessGrantSource', () => {
  const ids = new SequentialIdGenerator();
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: [GetUserAccessRpc],
  });
  api.router.register(GetUserAccessRpc, new StubUserAccessHandler());
  const source = new InternalAccessGrantSource(api.client, ids);

  it('returns the permissions, features and flags identity answers', async () => {
    await expect(source.fetch(TENANT, MEMBER)).resolves.toEqual({
      permissions: [Permission.TasksRead],
      platformRoles: [],
      features: [PlanFeature.AdvancedReports],
      flags: [FeatureFlag.NewReports],
      permissionVersion: '3.7',
    });
  });

  it('reports the auth state as unavailable when identity does not answer with a grant', async () => {
    await expect(source.fetch(TENANT, STRANGER)).rejects.toMatchObject({
      code: PlatformErrorCode.DependencyUnavailable,
    });
  });
});
