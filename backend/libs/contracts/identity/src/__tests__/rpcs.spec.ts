import { Compensation } from '@contracts/platform';
import { identityContract } from '../contract.ts';
import { IdentityRpc } from '../enums/identifiers.enum.ts';

const calls = Object.values(identityContract.rpcs);

describe('identity internal RPCs', () => {
  it('uses every IdentityRpc value exactly once', () => {
    const ids = calls.map((op) => op.id);
    expect([...ids].sort()).toEqual(Object.values(IdentityRpc).sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(calls.map((op) => [op.id, op] as const))(
    'makes %s idempotent',
    (_id, op) => {
      expect(op.idempotent).toBe(true);
    },
  );

  it.each(calls.filter((op) => op.mutating).map((op) => [op.id, op] as const))(
    'declares the compensation of %s',
    (_id, op) => {
      expect(op.compensatedBy).toBeDefined();
    },
  );

  it('pairs suspend and reactivate for users and tenants', () => {
    const byId = new Map(calls.map((op) => [op.id, op]));
    const suspendUser = byId.get(IdentityRpc.SuspendUser);
    const reactivateUser = byId.get(IdentityRpc.ReactivateUser);
    const suspendTenant = byId.get(IdentityRpc.SuspendTenant);
    const reactivateTenant = byId.get(IdentityRpc.ReactivateTenant);
    expect(suspendUser?.compensatedBy).toBe(IdentityRpc.ReactivateUser);
    expect(reactivateUser?.compensatedBy).toBe(IdentityRpc.SuspendUser);
    expect(suspendTenant?.compensatedBy).toBe(IdentityRpc.ReactivateTenant);
    expect(reactivateTenant?.compensatedBy).toBe(IdentityRpc.SuspendTenant);
    expect(suspendUser?.errors).toEqual(['IDENTITY.USER.NOT_FOUND']);
    expect(reactivateTenant?.errors).toEqual(['IDENTITY.TENANT.NOT_FOUND']);
  });

  it('compensates the tenant creation with its discard', () => {
    const create = calls.find((op) => op.id === IdentityRpc.CreateTenant);
    expect(create?.compensatedBy).toBe(IdentityRpc.DiscardTenant);
    expect(create?.errors).toEqual(['IDENTITY.TENANT.SLUG_TAKEN']);
  });

  it('compensates the activation with the deactivation', () => {
    const activate = calls.find((op) => op.id === IdentityRpc.ActivateTenant);
    const deactivate = calls.find(
      (op) => op.id === IdentityRpc.DeactivateTenant,
    );
    expect(activate?.compensatedBy).toBe(IdentityRpc.DeactivateTenant);
    expect(deactivate?.compensatedBy).toBe(Compensation.None);
    expect(deactivate?.compensationReason).toMatch(
      /compensation of the activation/,
    );
  });

  it('marks the discard as uncompensated with a reason', () => {
    const discard = calls.find((op) => op.id === IdentityRpc.DiscardTenant);
    expect(discard?.compensatedBy).toBe(Compensation.None);
    expect(discard?.compensationReason).toMatch(/being provisioned/);
  });

  it('keeps the read calls free of compensation', () => {
    const reads = calls.filter((op) => !op.mutating);
    expect(reads.map((op) => op.id).sort()).toEqual(
      [
        IdentityRpc.GetUserAccess,
        IdentityRpc.GetCustomerPermissions,
        IdentityRpc.GetUserProfile,
        IdentityRpc.AuthenticateApiKey,
        IdentityRpc.ListPushTargets,
        IdentityRpc.ListMembersByPermission,
        IdentityRpc.TenantDirectoryDescribe,
        IdentityRpc.ListTenants,
        IdentityRpc.CountTenants,
        IdentityRpc.ListTenantMoveTargets,
        IdentityRpc.GetTenant,
        IdentityRpc.ScheduledJobsList,
        IdentityRpc.ScheduledJobRuns,
        IdentityRpc.LongJobsList,
        IdentityRpc.FeatureFlagsList,
      ].sort(),
    );
    for (const op of reads) {
      expect(op.compensatedBy).toBeUndefined();
    }
  });
});
