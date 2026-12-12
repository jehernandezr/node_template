import { BillingRpc } from '@contracts/billing';
import { IdentityRpc } from '@contracts/identity';
import { NotificationsRpc } from '@contracts/notifications';
import { PlatformErrorCode } from '@contracts/platform';
import { ReportsRpc } from '@contracts/reports';
import { TasksRpc } from '@contracts/tasks';
import { RpcOutcome } from '@platform/primitives';
import { SagaRecoveryJob } from '../../../saga-recovery-job.ts';
import { SagaStatus } from '../../../../domain/saga.enum.ts';
import {
  CrashingSagaStore,
  ProcessDied,
} from '../../../../__tests__/utils/crashing-saga-store.ts';
import { SagaEngineKit } from '../../../../__tests__/utils/saga-engine-kit.ts';
import { TenantMoveErrorCode } from '@platform/tenant-move';
import { RecordingParticipants } from '../../../../../../__tests__/utils/index.ts';
import { SagasRpc, type MoveTenantState } from '@contracts/sagas';
import { MoveTenantSaga } from '../move-tenant.saga.ts';

const LEASE_EXPIRED_MS = 30_001;
const SAGA_ID = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f11';
const REF = {
  moveId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f12',
  tenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a05',
  targetGroup: 'sa-group-1',
  targetRegion: 'sa-east-1',
};
const MOVE: MoveTenantState = {
  ...REF,
  sourceGroup: 'us-group-1',
  sourceRegion: 'us-east-1',
};

const SYNCS = [
  IdentityRpc.TenantMoveSync,
  TasksRpc.TenantMoveSync,
  NotificationsRpc.TenantMoveSync,
  ReportsRpc.TenantMoveSync,
  BillingRpc.TenantMoveSync,
  SagasRpc.TenantMoveSync,
];
const FINALIZES = [
  IdentityRpc.TenantMoveFinalize,
  TasksRpc.TenantMoveFinalize,
  NotificationsRpc.TenantMoveFinalize,
  ReportsRpc.TenantMoveFinalize,
  BillingRpc.TenantMoveFinalize,
  SagasRpc.TenantMoveFinalize,
];
const POINTS = [
  IdentityRpc.TenantMovePoint,
  TasksRpc.TenantMovePoint,
  NotificationsRpc.TenantMovePoint,
  ReportsRpc.TenantMovePoint,
  BillingRpc.TenantMovePoint,
  SagasRpc.TenantMovePoint,
];
const REOPENS = [
  IdentityRpc.TenantMoveReopen,
  TasksRpc.TenantMoveReopen,
  NotificationsRpc.TenantMoveReopen,
  ReportsRpc.TenantMoveReopen,
  BillingRpc.TenantMoveReopen,
  SagasRpc.TenantMoveReopen,
];

const kitOf = (
  participants: RecordingParticipants,
  store = new CrashingSagaStore(),
) =>
  new SagaEngineKit({
    invoker: participants,
    definitions: [new MoveTenantSaga()],
    store,
  });

describe('MoveTenantSaga', () => {
  it('copies every service, freezes and verifies each one, points them all to the target and then reopens them', async () => {
    const participants = new RecordingParticipants();

    const saga = await kitOf(participants).sagas.start(MoveTenantSaga, {
      state: MOVE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Completed);
    expect(participants.callIds()).toEqual([
      ...SYNCS,
      ...FINALIZES,
      ...POINTS,
      ...REOPENS,
      IdentityRpc.FinishTenantMove,
    ]);
    for (const call of participants.callIds()) {
      expect(participants.inputOf(call)).toEqual(REF);
    }
  });

  it('discards the copy of every service already touched when one cannot verify its data', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      ReportsRpc.TenantMoveFinalize,
      RpcOutcome.businessError(PlatformErrorCode.ValidationInvalidInput),
    );

    const saga = await kitOf(participants).sagas.start(MoveTenantSaga, {
      state: MOVE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    const aborts = participants
      .callIds()
      .filter((call) => call.endsWith('.tenant-move.abort.v1'));
    expect(new Set(aborts)).toEqual(
      new Set([
        IdentityRpc.TenantMoveAbort,
        TasksRpc.TenantMoveAbort,
        NotificationsRpc.TenantMoveAbort,
        ReportsRpc.TenantMoveAbort,
        BillingRpc.TenantMoveAbort,
        SagasRpc.TenantMoveAbort,
      ]),
    );
    expect(participants.callIds()).not.toContain(IdentityRpc.TenantMovePoint);
  });

  it('points every service back to the source and discards the copies when one cannot point to the target', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      TasksRpc.TenantMovePoint,
      RpcOutcome.businessError(PlatformErrorCode.ValidationInvalidInput),
    );

    const saga = await kitOf(participants).sagas.start(MoveTenantSaga, {
      state: MOVE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    const undone = participants
      .callIds()
      .slice(SYNCS.length + FINALIZES.length + 2);
    expect(undone[0]).toBe(IdentityRpc.TenantMoveUnpoint);
    expect(participants.inputOf(IdentityRpc.TenantMoveUnpoint)).toEqual(MOVE);
    expect(
      new Set(undone.filter((call) => call.endsWith('.abort.v1'))).size,
    ).toBe(6);
    expect(participants.callIds()).not.toContain(IdentityRpc.TenantMoveReopen);
  });

  it('asks for intervention instead of moving the tenant back once writes reopen on the target', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      TasksRpc.TenantMoveReopen,
      RpcOutcome.businessError(PlatformErrorCode.ValidationInvalidInput),
    );

    const saga = await kitOf(participants).sagas.start(MoveTenantSaga, {
      state: MOVE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.RequiresIntervention);
    expect(
      participants
        .callIds()
        .some(
          (call) =>
            call.endsWith('.tenant-move.abort.v1') ||
            call.endsWith('.tenant-move.unpoint.v1'),
        ),
    ).toBe(false);
    expect(participants.callIds()).not.toContain(IdentityRpc.FinishTenantMove);
  });

  it('resumes after a crash in the middle of a finalize and verifies that service once', async () => {
    const participants = new RecordingParticipants();
    const store = new CrashingSagaStore();
    const kit = kitOf(participants, store);
    store.crashBeforeOutcome(SYNCS.length + 1);

    await expect(
      kit.sagas.start(MoveTenantSaga, { state: MOVE, sagaId: SAGA_ID }),
    ).rejects.toBeInstanceOf(ProcessDied);
    kit.clock.advance(LEASE_EXPIRED_MS);
    await new SagaRecoveryJob({
      sagas: kit.managerFor('node-b'),
      store: kit.store,
      settings: kit.settings,
      clock: kit.clock,
    }).run();

    expect((await kit.store.get(SAGA_ID))?.status).toBe(SagaStatus.Completed);
    expect(participants.effectsOf(TasksRpc.TenantMoveFinalize)).toBe(1);
    expect(participants.effectsOf(BillingRpc.TenantMoveReopen)).toBe(1);
  });

  it('keeps calling a finalize that answers that its round goes on past the suspension cap, without freezing the tenant for good', async () => {
    const participants = new RecordingParticipants();
    const rounds = 25;
    for (let round = 0; round < rounds; round += 1) {
      participants.answer(
        BillingRpc.TenantMoveFinalize,
        RpcOutcome.transientFailure(TenantMoveErrorCode.RoundPending),
      );
    }
    const kit = kitOf(participants);
    let saga = await kit.sagas.start(MoveTenantSaga, {
      state: MOVE,
      sagaId: SAGA_ID,
    });

    for (let round = 0; round < rounds; round += 1) {
      expect(saga.status).toBe(SagaStatus.Suspended);
      kit.clock.advance(LEASE_EXPIRED_MS);
      saga = await kit.managerFor('node-b').resume(SAGA_ID);
    }

    expect(saga.status).toBe(SagaStatus.Completed);
  });
});
