import {
  GetCustomerPermissionsRpc,
  type CustomerPermissionSet,
  type GetCustomerPermissionsInput,
} from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { InternalCustomerGrantSource } from '../internal-customer-grant-source.ts';

const testIds = new SequentialIdGenerator();

const TENANT = testIds.next().toString();
const CUSTOMER = testIds.next().toString();
const BROKEN = testIds.next().toString();

/** Fake identity: gives one customer a permission and fails for another. */
class StubCustomerPermissionsHandler extends RpcHandler<
  typeof GetCustomerPermissionsRpc
> {
  override async handle(
    input: GetCustomerPermissionsInput,
  ): Promise<HandlerResult<CustomerPermissionSet>> {
    if (input.customerId === BROKEN) {
      throw new Error('identity is down');
    }
    return {
      outcome: RpcOutcome.success({
        permissions:
          input.customerId === CUSTOMER && input.tenantId === TENANT
            ? ['orders:place']
            : [],
      }),
    };
  }
}

describe('InternalCustomerGrantSource', () => {
  const ids = new SequentialIdGenerator();
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: [GetCustomerPermissionsRpc],
  });
  api.router.register(
    GetCustomerPermissionsRpc,
    new StubCustomerPermissionsHandler(),
  );
  const source = new InternalCustomerGrantSource(api.client, ids);

  it('returns the permissions identity answers for the customer of the business', async () => {
    await expect(source.fetch(TENANT, CUSTOMER)).resolves.toEqual({
      permissions: ['orders:place'],
    });
  });

  it('reports the auth state as unavailable when identity does not answer', async () => {
    await expect(source.fetch(TENANT, BROKEN)).rejects.toMatchObject({
      code: PlatformErrorCode.DependencyUnavailable,
    });
  });
});
