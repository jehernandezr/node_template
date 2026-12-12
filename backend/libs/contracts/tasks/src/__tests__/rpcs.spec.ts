import { Compensation, validateContract } from '@contracts/platform';
import { tasksContract } from '../contract.ts';
import { TasksRpc } from '../enums/identifiers.enum.ts';
import {
  EraseTasksUserDataRpc,
  ListTaskChangesRpc,
} from '../internal/task.rpcs.ts';
import {
  EraseTasksUserInputSchema,
  ListTaskChangesInputSchema,
} from '../schemas/task.schema.ts';
import { Ids, Now, UuidV4 } from './utils/fixtures.ts';

const calls = Object.values(tasksContract.rpcs);

const byId = new Map(calls.map((op) => [op.id, op]));

describe('tasks internal RPCs', () => {
  it('uses every TasksRpc value exactly once', () => {
    const ids = calls.map((op) => op.id);
    expect([...ids].sort()).toEqual(Object.values(TasksRpc).sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(calls.map((op) => [op.id, op] as const))(
    'makes %s idempotent',
    (_id, op) => {
      expect(op.idempotent).toBe(true);
    },
  );

  it('keeps the change listing free of mutation and compensation', () => {
    const list = byId.get(TasksRpc.ListChanges);
    expect(list).toBe(ListTaskChangesRpc);
    expect(list?.mutating).toBe(false);
    expect(list?.compensatedBy).toBeUndefined();
  });

  it('compensates the user erasure with the restore, which is not compensated itself', () => {
    const erase = byId.get(TasksRpc.EraseUserData);
    expect(erase).toBe(EraseTasksUserDataRpc);
    expect(erase?.compensatedBy).toBe(TasksRpc.RestoreUserData);
    const restore = byId.get(TasksRpc.RestoreUserData);
    expect(restore?.compensatedBy).toBe(Compensation.None);
    expect(restore?.compensationReason?.trim().length).toBeGreaterThan(0);
  });

  it('compensates the tenant move sync and finalize with the abort', () => {
    expect(byId.get(TasksRpc.TenantMoveSync)?.compensatedBy).toBe(
      TasksRpc.TenantMoveAbort,
    );
    expect(byId.get(TasksRpc.TenantMoveFinalize)?.compensatedBy).toBe(
      TasksRpc.TenantMoveAbort,
    );
  });

  it('registers the four tenant move RPCs', () => {
    for (const id of [
      TasksRpc.TenantMoveSync,
      TasksRpc.TenantMoveFinalize,
      TasksRpc.TenantMoveAbort,
      TasksRpc.TenantMoveCleanup,
    ]) {
      expect(byId.has(id)).toBe(true);
    }
  });

  it('validates the change listing input', () => {
    expect(
      validateContract(ListTaskChangesInputSchema, {
        tenantId: Ids.tenant,
        updatedAfter: Now,
        limit: 50,
      }).ok,
    ).toBe(true);
    expect(
      validateContract(ListTaskChangesInputSchema, {
        tenantId: UuidV4,
      }).ok,
    ).toBe(false);
    expect(
      validateContract(ListTaskChangesInputSchema, {
        tenantId: Ids.tenant,
        updatedAfter: '13/11/2026',
      }).ok,
    ).toBe(false);
  });

  it('validates the erasure input', () => {
    const user = { userId: Ids.user, homeTenantId: Ids.tenant };
    expect(validateContract(EraseTasksUserInputSchema, { user }).ok).toBe(true);
    expect(
      validateContract(EraseTasksUserInputSchema, {
        user: { userId: Ids.user },
      }).ok,
    ).toBe(false);
    expect(
      validateContract(EraseTasksUserInputSchema, { user, extra: 1 }).ok,
    ).toBe(false);
  });
});
