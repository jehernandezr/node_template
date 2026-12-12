import { IdentityErrorCode, IdentityCall } from '@contracts/identity';
import { NotificationsCall } from '@contracts/notifications';
import { ReportsCall } from '@contracts/reports';
import { TasksCall } from '@contracts/tasks';
import { CallOutcome } from '@platform/primitives';
import { SagaRecoveryJob } from '../../../saga-recovery-job.ts';
import { SagaStatus } from '../../../../domain/saga.enum.ts';
import {
  CrashingSagaStore,
  ProcessDied,
} from '../../../../__tests__/utils/crashing-saga-store.ts';
import { SagaEngineKit } from '../../../../__tests__/utils/saga-engine-kit.ts';
import { RecordingParticipants } from '../../../../../../__tests__/utils/index.ts';
import { DeleteAccountSaga } from '../delete-account.saga.ts';

const LEASE_EXPIRED_MS = 30_001;
const SAGA_ID = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f02';
const USER = {
  userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01',
  homeTenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01',
};

const kitOf = (
  participants: RecordingParticipants,
  store = new CrashingSagaStore(),
) =>
  new SagaEngineKit({
    invoker: participants,
    definitions: [new DeleteAccountSaga()],
    store,
  });

const recoverWith = (kit: SagaEngineKit) =>
  new SagaRecoveryJob({
    sagas: kit.managerFor('node-b'),
    store: kit.store,
    settings: kit.settings,
    clock: kit.clock,
  }).run();

describe('DeleteAccountSaga', () => {
  it('suspends the user, has every service erase its data and erases the user last', async () => {
    const participants = new RecordingParticipants();

    const saga = await kitOf(participants).sagas.start(DeleteAccountSaga, {
      state: { user: USER },
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Completed);
    expect(participants.callIds()).toEqual([
      IdentityCall.SuspendUser,
      TasksCall.EraseUserData,
      NotificationsCall.EraseUserData,
      ReportsCall.EraseUserData,
      IdentityCall.EraseUser,
    ]);
    expect(participants.inputOf(TasksCall.EraseUserData)).toEqual({
      user: USER,
    });
    expect(participants.inputOf(IdentityCall.EraseUser)).toEqual({
      userId: USER.userId,
    });
  });

  it('erases nothing when the user cannot be suspended', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      IdentityCall.SuspendUser,
      CallOutcome.businessError(IdentityErrorCode.UserNotFound),
    );

    const saga = await kitOf(participants).sagas.start(DeleteAccountSaga, {
      state: { user: USER },
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    expect(participants.callIds()).toEqual([IdentityCall.SuspendUser]);
  });

  it('restores the user in every service and reactivates it when a service refuses to erase', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      ReportsCall.EraseUserData,
      CallOutcome.businessError(IdentityErrorCode.UserNotFound),
    );

    const saga = await kitOf(participants).sagas.start(DeleteAccountSaga, {
      state: { user: USER },
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    expect(participants.callIds()).toEqual([
      IdentityCall.SuspendUser,
      TasksCall.EraseUserData,
      NotificationsCall.EraseUserData,
      ReportsCall.EraseUserData,
      NotificationsCall.RestoreUserData,
      TasksCall.RestoreUserData,
      IdentityCall.ReactivateUser,
    ]);
    expect(participants.inputOf(TasksCall.RestoreUserData)).toEqual({
      user: USER,
    });
    expect(participants.callIds()).not.toContain(IdentityCall.EraseUser);
  });

  it('resumes after a crash while notifications erased and finishes with each erase applied once', async () => {
    const participants = new RecordingParticipants();
    const store = new CrashingSagaStore();
    const kit = kitOf(participants, store);
    store.crashBeforeOutcome(2);

    await expect(
      kit.sagas.start(DeleteAccountSaga, {
        state: { user: USER },
        sagaId: SAGA_ID,
      }),
    ).rejects.toBeInstanceOf(ProcessDied);
    kit.clock.advance(LEASE_EXPIRED_MS);
    await recoverWith(kit);

    expect((await kit.store.get(SAGA_ID))?.status).toBe(SagaStatus.Completed);
    expect(
      new Set(participants.keysOf(NotificationsCall.EraseUserData)).size,
    ).toBe(1);
    expect(participants.effectsOf(NotificationsCall.EraseUserData)).toBe(1);
    expect(participants.effectsOf(IdentityCall.EraseUser)).toBe(1);
  });

  it('resumes a saga that died right after dispatching the suspension and suspends the user once', async () => {
    const participants = new RecordingParticipants();
    const store = new CrashingSagaStore();
    const kit = kitOf(participants, store);
    store.crashAfterDispatch(0);

    await expect(
      kit.sagas.start(DeleteAccountSaga, {
        state: { user: USER },
        sagaId: SAGA_ID,
      }),
    ).rejects.toBeInstanceOf(ProcessDied);
    kit.clock.advance(LEASE_EXPIRED_MS);
    await recoverWith(kit);

    expect(participants.effectsOf(IdentityCall.SuspendUser)).toBe(1);
    expect((await kit.store.get(SAGA_ID))?.status).toBe(SagaStatus.Completed);
  });
});
