import { Compensation, validateContract } from '@contracts/platform';
import { reportsContract } from '../contract.js';
import { ReportsCall } from '../enums/identifiers.enum.js';
import { Ids, UuidV4 } from './utils/fixtures.js';

const calls = Object.values(reportsContract.calls);

describe('reports internal calls', () => {
  it('uses every ReportsCall value exactly once', () => {
    const ids = calls.map((op) => op.id);
    expect([...ids].sort()).toEqual(Object.values(ReportsCall).sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(calls.map((op) => [op.id, op] as const))(
    'makes %s idempotent',
    (_id, op) => {
      expect(op.idempotent).toBe(true);
    },
  );

  it('compensates the erasure with the restore', () => {
    expect(reportsContract.calls.eraseUserData.compensatedBy).toBe(
      ReportsCall.RestoreUserData,
    );
  });

  it('leaves the restore and the abort, switch and cleanup of a move without compensation', () => {
    const uncompensated = [
      reportsContract.calls.restoreUserData,
      reportsContract.calls.tenantMoveAbort,
      reportsContract.calls.tenantMoveSwitch,
      reportsContract.calls.tenantMoveCleanup,
    ];
    for (const op of uncompensated) {
      expect(op.compensatedBy).toBe(Compensation.None);
      expect(op.compensationReason?.trim().length).toBeGreaterThan(0);
    }
  });

  it('compensates the sync and the finalize of a move with the abort', () => {
    expect(reportsContract.calls.tenantMoveSync.compensatedBy).toBe(
      ReportsCall.TenantMoveAbort,
    );
    expect(reportsContract.calls.tenantMoveFinalize.compensatedBy).toBe(
      ReportsCall.TenantMoveAbort,
    );
  });

  it('accepts a valid erasure input and rejects an invalid one', () => {
    const { input } = reportsContract.calls.eraseUserData;
    const user = { userId: Ids.user, homeTenantId: Ids.tenant };
    expect(validateContract(input, { user }).ok).toBe(true);
    expect(validateContract(input, {}).ok).toBe(false);
    expect(
      validateContract(input, { user: { ...user, userId: UuidV4 } }).ok,
    ).toBe(false);
    expect(validateContract(input, { user, extra: true }).ok).toBe(false);
  });

  it('accepts the erasure result with its affected rows', () => {
    const { output } = reportsContract.calls.eraseUserData;
    expect(
      validateContract(output, {
        userId: Ids.user,
        affectedRows: 3,
        erased: [{ tenantId: Ids.user, runIds: [Ids.user] }],
      }).ok,
    ).toBe(true);
    expect(
      validateContract(output, {
        userId: Ids.user,
        affectedRows: -1,
        erased: [],
      }).ok,
    ).toBe(false);
  });
});
