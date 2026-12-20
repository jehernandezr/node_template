import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { FilesRpc } from '@contracts/files';
import { IdentityErrorCode, IdentityRpc } from '@contracts/identity';
import { NotificationsRpc } from '@contracts/notifications';
import { ReportsRpc } from '@contracts/reports';
import { TasksRpc } from '@contracts/tasks';
import { RpcOutcome } from '@platform/primitives';
import { SagaRecoveryJob, SagaStatus } from '@apps/sagas/engine';
import { CrashingSagaStore, ProcessDied } from '@apps/sagas/test-utils';
import { SagaEngineKit } from '@apps/sagas/test-utils';
import { RecordingParticipants } from '@apps/sagas/test-utils';
import { DeleteAccountSaga } from '../delete-account.saga.ts';

const ids = new SequentialIdGenerator();

const LEASE_EXPIRED_MS = 30_001;
const SAGA_ID = ids.next().toString();
const USER = {
  userId: ids.next().toString(),
  homeTenantId: ids.next().toString(),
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
      IdentityRpc.SuspendUser,
      TasksRpc.EraseUserData,
      NotificationsRpc.EraseUserData,
      ReportsRpc.EraseUserData,
      FilesRpc.EraseUserData,
      IdentityRpc.EraseUser,
    ]);
    expect(participants.inputOf(TasksRpc.EraseUserData)).toEqual({
      user: USER,
    });
    expect(participants.inputOf(IdentityRpc.EraseUser)).toEqual({
      userId: USER.userId,
    });
  });

  it('erases nothing when the user cannot be suspended', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      IdentityRpc.SuspendUser,
      RpcOutcome.businessError(IdentityErrorCode.UserNotFound),
    );

    const saga = await kitOf(participants).sagas.start(DeleteAccountSaga, {
      state: { user: USER },
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    expect(participants.callIds()).toEqual([IdentityRpc.SuspendUser]);
  });

  it('restores the user in every service and reactivates it when a service refuses to erase', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      FilesRpc.EraseUserData,
      RpcOutcome.businessError(IdentityErrorCode.UserNotFound),
    );

    const saga = await kitOf(participants).sagas.start(DeleteAccountSaga, {
      state: { user: USER },
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    expect(participants.callIds()).toEqual([
      IdentityRpc.SuspendUser,
      TasksRpc.EraseUserData,
      NotificationsRpc.EraseUserData,
      ReportsRpc.EraseUserData,
      FilesRpc.EraseUserData,
      ReportsRpc.RestoreUserData,
      NotificationsRpc.RestoreUserData,
      TasksRpc.RestoreUserData,
      IdentityRpc.ReactivateUser,
    ]);
    expect(participants.inputOf(TasksRpc.RestoreUserData)).toEqual({
      user: USER,
    });
    expect(participants.callIds()).not.toContain(IdentityRpc.EraseUser);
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
      new Set(participants.keysOf(NotificationsRpc.EraseUserData)).size,
    ).toBe(1);
    expect(participants.effectsOf(NotificationsRpc.EraseUserData)).toBe(1);
    expect(participants.effectsOf(IdentityRpc.EraseUser)).toBe(1);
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

    expect(participants.effectsOf(IdentityRpc.SuspendUser)).toBe(1);
    expect((await kit.store.get(SAGA_ID))?.status).toBe(SagaStatus.Completed);
  });
});
