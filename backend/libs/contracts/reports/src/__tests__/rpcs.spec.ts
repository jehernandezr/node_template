import { Compensation, validateContract } from '@contracts/platform';
import { reportsContract } from '../contract.ts';
import { ReportsRpc } from '../enums/identifiers.enum.ts';
import { Ids, UuidV4 } from './utils/fixtures.ts';

const calls = Object.values(reportsContract.rpcs);

describe('reports internal RPCs', () => {
  it('uses every ReportsRpc value exactly once', () => {
    const ids = calls.map((op) => op.id);
    expect([...ids].sort()).toEqual(Object.values(ReportsRpc).sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(calls.map((op) => [op.id, op] as const))(
    'makes %s idempotent',
    (_id, op) => {
      expect(op.idempotent).toBe(true);
    },
  );

  it('compensates the erasure with the restore', () => {
    expect(reportsContract.rpcs.eraseUserData.compensatedBy).toBe(
      ReportsRpc.RestoreUserData,
    );
  });

  it('leaves the restore and the abort, unpoint, reopen and cleanup of a move without compensation', () => {
    const uncompensated = [
      reportsContract.rpcs.restoreUserData,
      reportsContract.rpcs.tenantMoveAbort,
      reportsContract.rpcs.tenantMoveUnpoint,
      reportsContract.rpcs.tenantMoveReopen,
      reportsContract.rpcs.tenantMoveCleanup,
    ];
    for (const op of uncompensated) {
      expect(op.compensatedBy).toBe(Compensation.None);
      expect(op.compensationReason?.trim().length).toBeGreaterThan(0);
    }
  });

  it('compensates the sync and the finalize of a move with the abort', () => {
    expect(reportsContract.rpcs.tenantMoveSync.compensatedBy).toBe(
      ReportsRpc.TenantMoveAbort,
    );
    expect(reportsContract.rpcs.tenantMoveFinalize.compensatedBy).toBe(
      ReportsRpc.TenantMoveAbort,
    );
  });

  it('accepts a valid erasure input and rejects an invalid one', () => {
    const { input } = reportsContract.rpcs.eraseUserData;
    const user = { userId: Ids.user, homeTenantId: Ids.tenant };
    expect(validateContract(input, { user }).ok).toBe(true);
    expect(validateContract(input, {}).ok).toBe(false);
    expect(
      validateContract(input, { user: { ...user, userId: UuidV4 } }).ok,
    ).toBe(false);
    expect(validateContract(input, { user, extra: true }).ok).toBe(false);
  });

  it('accepts the erasure result with its instant', () => {
    const { output } = reportsContract.rpcs.eraseUserData;
    expect(
      validateContract(output, {
        userId: Ids.user,
        erasedAt: '2026-12-01T00:00:00.000Z',
      }).ok,
    ).toBe(true);
    expect(
      validateContract(output, { userId: Ids.user, erasedAt: 'yesterday' }).ok,
    ).toBe(false);
  });
});
