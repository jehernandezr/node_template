import { Compensation } from '../../enums/compensation.enum.ts';
import { defineTenantMoveRpcs } from '../define-tenant-move.ts';
import { defineServiceContract } from '../define-service-contract.ts';

describe('defineTenantMoveRpcs', () => {
  const moves = defineTenantMoveRpcs('sample');

  it('names the eight calls after the service', () => {
    expect(moves.tenantMoveSync.id).toBe('sample.tenant-move.sync.v1');
    expect(moves.tenantMoveFinalize.id).toBe('sample.tenant-move.finalize.v1');
    expect(moves.tenantMoveAbort.id).toBe('sample.tenant-move.abort.v1');
    expect(moves.tenantMovePoint.id).toBe('sample.tenant-move.point.v1');
    expect(moves.tenantMoveUnpoint.id).toBe('sample.tenant-move.unpoint.v1');
    expect(moves.tenantMoveReopen.id).toBe('sample.tenant-move.reopen.v1');
    expect(moves.tenantMoveCleanup.id).toBe('sample.tenant-move.cleanup.v1');
    expect(moves.tenantMoveErase.id).toBe('sample.tenant-move.erase.v1');
  });

  it('reverts the copy with the abort and the pointing with the unpoint, and leaves the rest without reverse', () => {
    expect(moves.tenantMoveSync.compensatedBy).toBe(moves.tenantMoveAbort.id);
    expect(moves.tenantMoveFinalize.compensatedBy).toBe(
      moves.tenantMoveAbort.id,
    );
    expect(moves.tenantMovePoint.compensatedBy).toBe(
      moves.tenantMoveUnpoint.id,
    );
    for (const op of [
      moves.tenantMoveAbort,
      moves.tenantMoveUnpoint,
      moves.tenantMoveReopen,
      moves.tenantMoveCleanup,
      moves.tenantMoveErase,
    ]) {
      expect(op.compensatedBy).toBe(Compensation.None);
      expect(op.compensationReason?.length).toBeGreaterThan(0);
    }
  });

  it('makes every RPC idempotent so a saga can repeat it', () => {
    for (const op of Object.values(moves)) {
      expect(op.idempotent).toBe(true);
      expect(op.timeoutMs).toBeGreaterThan(0);
    }
  });

  it('fits in a service contract', () => {
    const contract = defineServiceContract({
      service: 'sample',
      description: 'Test service.',
      rpcs: { ...moves },
    });
    expect(Object.keys(contract.rpcs)).toEqual([
      'tenantMoveSync',
      'tenantMoveFinalize',
      'tenantMoveAbort',
      'tenantMovePoint',
      'tenantMoveUnpoint',
      'tenantMoveReopen',
      'tenantMoveCleanup',
      'tenantMoveErase',
    ]);
  });
});
