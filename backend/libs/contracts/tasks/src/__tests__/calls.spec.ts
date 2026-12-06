import { Compensation, validateContract } from '@contracts/platform';
import { tasksContract } from '../contract.ts';
import { TasksCall } from '../enums/identifiers.enum.ts';
import {
  EraseTasksUserDataCall,
  ListTaskChangesCall,
} from '../internal/task.calls.ts';
import {
  EraseTasksUserInputSchema,
  ListTaskChangesInputSchema,
} from '../schemas/task.schema.ts';
import { Ids, Now, UuidV4 } from './utils/fixtures.ts';

const calls = Object.values(tasksContract.calls);

const byId = new Map(calls.map((op) => [op.id, op]));

describe('tasks internal calls', () => {
  it('uses every TasksCall value exactly once', () => {
    const ids = calls.map((op) => op.id);
    expect([...ids].sort()).toEqual(Object.values(TasksCall).sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(calls.map((op) => [op.id, op] as const))(
    'makes %s idempotent',
    (_id, op) => {
      expect(op.idempotent).toBe(true);
    },
  );

  it('keeps the change listing free of mutation and compensation', () => {
    const list = byId.get(TasksCall.ListChanges);
    expect(list).toBe(ListTaskChangesCall);
    expect(list?.mutating).toBe(false);
    expect(list?.compensatedBy).toBeUndefined();
  });

  it('compensates the user erasure with the restore, which is not compensated itself', () => {
    const erase = byId.get(TasksCall.EraseUserData);
    expect(erase).toBe(EraseTasksUserDataCall);
    expect(erase?.compensatedBy).toBe(TasksCall.RestoreUserData);
    const restore = byId.get(TasksCall.RestoreUserData);
    expect(restore?.compensatedBy).toBe(Compensation.None);
    expect(restore?.compensationReason?.trim().length).toBeGreaterThan(0);
  });

  it('compensates the tenant move sync and finalize with the abort', () => {
    expect(byId.get(TasksCall.TenantMoveSync)?.compensatedBy).toBe(
      TasksCall.TenantMoveAbort,
    );
    expect(byId.get(TasksCall.TenantMoveFinalize)?.compensatedBy).toBe(
      TasksCall.TenantMoveAbort,
    );
  });

  it('registers the four tenant move calls', () => {
    for (const id of [
      TasksCall.TenantMoveSync,
      TasksCall.TenantMoveFinalize,
      TasksCall.TenantMoveAbort,
      TasksCall.TenantMoveCleanup,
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
