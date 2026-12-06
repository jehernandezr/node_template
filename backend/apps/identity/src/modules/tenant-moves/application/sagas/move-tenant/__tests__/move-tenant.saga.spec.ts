import { BillingCall } from '@contracts/billing';
import { IdentityCall } from '@contracts/identity';
import { NotificationsCall } from '@contracts/notifications';
import { PlatformErrorCode } from '@contracts/platform';
import { ReportsCall } from '@contracts/reports';
import { TasksCall } from '@contracts/tasks';
import { CallOutcome } from '@platform/primitives';
import { AmbientSagaScopes, SagaRecoveryJob, SagaStatus } from '@platform/saga';
import {
  CrashingSagaStore,
  ProcessDied,
  SagaEngineKit,
} from '@platform/saga/test-utils';
import { TenantMoveErrorCode } from '@platform/tenant-move';
import { RecordingParticipants } from '../../../../../../__tests__/utils/index.ts';
import { MoveTenantSaga, type MoveTenantState } from '../move-tenant.saga.ts';

const LEASE_EXPIRED_MS = 30_001;
const SAGA_ID = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f11';
const MOVE: MoveTenantState = {
  moveId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f12',
  tenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a05',
  targetGroup: 'sa-group-1',
  targetRegion: 'sa-east-1',
};

const SYNCS = [
  IdentityCall.TenantMoveSync,
  TasksCall.TenantMoveSync,
  NotificationsCall.TenantMoveSync,
  ReportsCall.TenantMoveSync,
  BillingCall.TenantMoveSync,
];
const FINALIZES = [
  IdentityCall.TenantMoveFinalize,
  TasksCall.TenantMoveFinalize,
  NotificationsCall.TenantMoveFinalize,
  ReportsCall.TenantMoveFinalize,
  BillingCall.TenantMoveFinalize,
];
const SWITCHES = [
  IdentityCall.TenantMoveSwitch,
  TasksCall.TenantMoveSwitch,
  NotificationsCall.TenantMoveSwitch,
  ReportsCall.TenantMoveSwitch,
  BillingCall.TenantMoveSwitch,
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
  it('copies every service, freezes and verifies each one, and then points them all to the target', async () => {
    const participants = new RecordingParticipants();

    const saga = await kitOf(participants).sagas.start(MoveTenantSaga, MOVE, {
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Completed);
    expect(participants.callIds()).toEqual([
      ...SYNCS,
      ...FINALIZES,
      ...SWITCHES,
      IdentityCall.FinishTenantMove,
    ]);
    for (const call of participants.callIds()) {
      expect(participants.inputOf(call)).toEqual(MOVE);
    }
  });

  it('discards the copy of every service already touched when one cannot verify its data', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      ReportsCall.TenantMoveFinalize,
      CallOutcome.businessError(PlatformErrorCode.ValidationInvalidInput),
    );

    const saga = await kitOf(participants).sagas.start(MoveTenantSaga, MOVE, {
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    const aborts = participants
      .callIds()
      .filter((call) => call.endsWith('.tenant-move.abort.v1'));
    expect(new Set(aborts)).toEqual(
      new Set([
        IdentityCall.TenantMoveAbort,
        TasksCall.TenantMoveAbort,
        NotificationsCall.TenantMoveAbort,
        ReportsCall.TenantMoveAbort,
        BillingCall.TenantMoveAbort,
      ]),
    );
    expect(participants.callIds()).not.toContain(IdentityCall.TenantMoveSwitch);
  });

  it('asks for intervention instead of moving the tenant back once a service points to the target', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      TasksCall.TenantMoveSwitch,
      CallOutcome.businessError(PlatformErrorCode.ValidationInvalidInput),
    );

    const saga = await kitOf(participants).sagas.start(MoveTenantSaga, MOVE, {
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.RequiresIntervention);
    expect(
      participants
        .callIds()
        .some((call) => call.endsWith('.tenant-move.abort.v1')),
    ).toBe(false);
    expect(participants.callIds()).not.toContain(IdentityCall.FinishTenantMove);
  });

  it('resumes after a crash in the middle of a finalize and verifies that service once', async () => {
    const participants = new RecordingParticipants();
    const store = new CrashingSagaStore();
    const kit = kitOf(participants, store);
    store.crashBeforeOutcome(SYNCS.length + 1);

    await expect(
      kit.sagas.start(MoveTenantSaga, MOVE, { sagaId: SAGA_ID }),
    ).rejects.toBeInstanceOf(ProcessDied);
    kit.clock.advance(LEASE_EXPIRED_MS);
    await new SagaRecoveryJob({
      engine: kit.engineFor('node-b'),
      store: kit.store,
      scopes: new AmbientSagaScopes(),
      settings: kit.settings,
      clock: kit.clock,
    }).run();

    expect((await kit.store.get(SAGA_ID))?.status).toBe(SagaStatus.Completed);
    expect(participants.effectsOf(TasksCall.TenantMoveFinalize)).toBe(1);
    expect(participants.effectsOf(BillingCall.TenantMoveSwitch)).toBe(1);
  });

  it('keeps calling a finalize that answers that its round goes on past the suspension cap, without freezing the tenant for good', async () => {
    const participants = new RecordingParticipants();
    const rounds = 25;
    for (let round = 0; round < rounds; round += 1) {
      participants.answer(
        BillingCall.TenantMoveFinalize,
        CallOutcome.transientFailure(TenantMoveErrorCode.RoundPending),
      );
    }
    const kit = kitOf(participants);
    let saga = await kit.sagas.start(MoveTenantSaga, MOVE, {
      sagaId: SAGA_ID,
    });

    for (let round = 0; round < rounds; round += 1) {
      expect(saga.status).toBe(SagaStatus.Suspended);
      kit.clock.advance(LEASE_EXPIRED_MS);
      saga = await kit.engineFor('node-b').resume(SAGA_ID);
    }

    expect(saga.status).toBe(SagaStatus.Completed);
  });
});
