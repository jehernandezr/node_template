import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { BillingErrorCode, BillingRpc } from '@contracts/billing';
import { IdentityErrorCode, IdentityRpc } from '@contracts/identity';
import { TENANT_MOVE_PARTICIPANTS } from '@contracts/sagas';
import { RpcOutcome } from '@platform/primitives';
import { SagaStatus } from '@apps/sagas/engine';
import { RecordingParticipants, SagaEngineKit } from '@apps/sagas/test-utils';
import { DeleteTenantSaga } from '../delete-tenant.saga.ts';

const ids = new SequentialIdGenerator();

const LEASE_EXPIRED_MS = 30_001;
const SAGA_ID = ids.next().toString();
const STATE = {
  erasureId: ids.next().toString(),
  tenantId: ids.next().toString(),
  requestedBy: ids.next().toString(),
  reason: 'Contract ended',
};
const ERASES = TENANT_MOVE_PARTICIPANTS.map(
  (service) => service.tenantMoveErase.id,
);

const kitOf = (participants: RecordingParticipants) =>
  new SagaEngineKit({
    invoker: participants,
    definitions: [new DeleteTenantSaga()],
  });

describe('DeleteTenantSaga', () => {
  it('marks the tenant, archives its invoices, detaches it and has every service erase it', async () => {
    const participants = new RecordingParticipants();

    const saga = await kitOf(participants).sagas.start(DeleteTenantSaga, {
      state: STATE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Completed);
    expect(participants.callIds()).toEqual([
      IdentityRpc.BeginTenantDeletion,
      BillingRpc.ArchiveTenantInvoices,
      IdentityRpc.DetachTenant,
      ...ERASES,
    ]);
    expect(participants.inputOf(IdentityRpc.BeginTenantDeletion)).toEqual({
      tenantId: STATE.tenantId,
      reason: STATE.reason,
    });
    expect(participants.inputOf(ERASES[0] ?? '')).toEqual({
      erasureId: STATE.erasureId,
      tenantId: STATE.tenantId,
    });
  });

  it('erases nothing when identity refuses to begin the deletion', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      IdentityRpc.BeginTenantDeletion,
      RpcOutcome.businessError(IdentityErrorCode.TenantMembersShared),
    );

    const saga = await kitOf(participants).sagas.start(DeleteTenantSaga, {
      state: STATE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    expect(participants.callIds()).toEqual([IdentityRpc.BeginTenantDeletion]);
  });

  it('repeats the archive while billing has invoices left and erases only after it', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      BillingRpc.ArchiveTenantInvoices,
      RpcOutcome.transientFailure(BillingErrorCode.InvoiceArchivePending),
    );
    const kit = kitOf(participants);
    let saga = await kit.sagas.start(DeleteTenantSaga, {
      state: STATE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Suspended);
    expect(participants.callIds()).not.toContain(IdentityRpc.DetachTenant);
    kit.clock.advance(LEASE_EXPIRED_MS);
    saga = await kit.managerFor('node-b').resume(SAGA_ID);

    expect(saga.status).toBe(SagaStatus.Completed);
    expect(participants.effectsOf(BillingRpc.ArchiveTenantInvoices)).toBe(2);
    expect(participants.effectsOf(ERASES.at(-1) ?? '')).toBe(1);
  });
});
