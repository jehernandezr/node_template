import { BillingErrorCode, BillingRpc } from '@contracts/billing';
import {
  IdentityErrorCode,
  IdentityRpc,
  TenantKind,
} from '@contracts/identity';
import {
  NotificationsErrorCode,
  NotificationsRpc,
  NotificationType,
  TemplateParameter,
} from '@contracts/notifications';
import { ReportsRpc } from '@contracts/reports';
import { TasksRpc } from '@contracts/tasks';
import { InternalApiReason } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import { SagaRecoveryJob } from '../../../saga-recovery-job.ts';
import { SagaStatus } from '../../../../domain/saga.enum.ts';
import { TenantMoveErrorCode } from '@platform/tenant-move';
import {
  CrashingSagaStore,
  ProcessDied,
} from '../../../../__tests__/utils/crashing-saga-store.ts';
import { SagaEngineKit } from '../../../../__tests__/utils/saga-engine-kit.ts';
import { RecordingParticipants } from '../../../../../../__tests__/utils/index.ts';
import { SagasRpc, type TenantOnboardingState } from '@contracts/sagas';
import { TenantOnboardingSaga } from '../tenant-onboarding.saga.ts';

const LEASE_EXPIRED_MS = 30_001;
/** Index of the step that opens the account: it comes after creating the tenant and placing it in the four directories. */
const OPEN_ACCOUNT_STEP = 5;
const SAGA_ID = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f01';
const STATE: TenantOnboardingState = {
  tenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a05',
  slug: 'acme',
  name: 'Acme',
  region: 'eu',
  owner: {
    userId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01',
    homeTenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01',
  },
  welcomeId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9d01',
  directory: {
    tenantId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a05',
    region: 'eu',
    groups: ['shard_1'],
    dedicated: false,
  },
};
/** The steps that record the tenant in each service's directory, in order. */
const PLACEMENTS = [
  TasksRpc.TenantDirectoryPlace,
  NotificationsRpc.TenantDirectoryPlace,
  ReportsRpc.TenantDirectoryPlace,
  BillingRpc.TenantDirectoryPlace,
  SagasRpc.TenantDirectoryPlace,
];
/** Their reversals, in the order in which compensation runs them. */
const REMOVALS = [
  SagasRpc.TenantDirectoryRemove,
  BillingRpc.TenantDirectoryRemove,
  ReportsRpc.TenantDirectoryRemove,
  NotificationsRpc.TenantDirectoryRemove,
  TasksRpc.TenantDirectoryRemove,
];

const kitOf = (
  participants: RecordingParticipants,
  store = new CrashingSagaStore(),
) =>
  new SagaEngineKit({
    invoker: participants,
    definitions: [new TenantOnboardingSaga()],
    store,
  });

describe('TenantOnboardingSaga', () => {
  it('creates the tenant, places it in every service, opens its billing account, activates it and welcomes its owner', async () => {
    const participants = new RecordingParticipants();

    const saga = await kitOf(participants).sagas.start(TenantOnboardingSaga, {
      state: STATE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Completed);
    expect(participants.callIds()).toEqual([
      IdentityRpc.CreateTenant,
      ...PLACEMENTS,
      BillingRpc.OpenAccount,
      IdentityRpc.ActivateTenant,
      NotificationsRpc.NotifyUser,
    ]);
    for (const placement of PLACEMENTS) {
      expect(participants.inputOf(placement)).toEqual(STATE.directory);
    }
    expect(participants.inputOf(IdentityRpc.CreateTenant)).toEqual({
      tenantId: STATE.tenantId,
      slug: 'acme',
      name: 'Acme',
      region: 'eu',
      kind: TenantKind.Organization,
      ownerUserId: STATE.owner.userId,
    });
    expect(participants.inputOf(NotificationsRpc.NotifyUser)).toEqual({
      notificationId: STATE.welcomeId,
      user: STATE.owner,
      tenantId: STATE.tenantId,
      type: NotificationType.AccountActivity,
      parameters: [{ name: TemplateParameter.TenantName, value: 'Acme' }],
    });
  });

  it('takes the tenant out of every directory and discards it when billing refuses to open its account', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      BillingRpc.OpenAccount,
      RpcOutcome.businessError(BillingErrorCode.PlanNotAvailable),
    );

    const saga = await kitOf(participants).sagas.start(TenantOnboardingSaga, {
      state: STATE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    expect(participants.callIds()).toEqual([
      IdentityRpc.CreateTenant,
      ...PLACEMENTS,
      BillingRpc.OpenAccount,
      ...REMOVALS,
      IdentityRpc.DiscardTenant,
    ]);
    for (const removal of REMOVALS) {
      expect(participants.inputOf(removal)).toEqual({
        tenantId: STATE.tenantId,
      });
    }
    expect(participants.inputOf(IdentityRpc.DiscardTenant)).toEqual({
      tenantId: STATE.tenantId,
    });
  });

  it('takes the tenant out of every directory it reached when a service refuses to place it', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      ReportsRpc.TenantDirectoryPlace,
      RpcOutcome.protocolViolation(
        InternalApiReason.UndeclaredError,
        TenantMoveErrorCode.UnknownTarget,
      ),
    );

    const saga = await kitOf(participants).sagas.start(TenantOnboardingSaga, {
      state: STATE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    expect(participants.callIds()).toEqual([
      IdentityRpc.CreateTenant,
      TasksRpc.TenantDirectoryPlace,
      NotificationsRpc.TenantDirectoryPlace,
      ReportsRpc.TenantDirectoryPlace,
      ReportsRpc.TenantDirectoryRemove,
      NotificationsRpc.TenantDirectoryRemove,
      TasksRpc.TenantDirectoryRemove,
      IdentityRpc.DiscardTenant,
    ]);
  });

  it('ends compensated without opening an account when another tenant took the slug first', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      IdentityRpc.CreateTenant,
      RpcOutcome.businessError(IdentityErrorCode.TenantSlugTaken),
    );

    const saga = await kitOf(participants).sagas.start(TenantOnboardingSaga, {
      state: STATE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    expect(participants.callIds()).toEqual([IdentityRpc.CreateTenant]);
  });

  it('undoes the activation and everything before it when the welcome fails for good', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      NotificationsRpc.NotifyUser,
      RpcOutcome.businessError(NotificationsErrorCode.EmailTemplateUnknown),
    );

    const saga = await kitOf(participants).sagas.start(TenantOnboardingSaga, {
      state: STATE,
      sagaId: SAGA_ID,
    });

    expect(saga.status).toBe(SagaStatus.Compensated);
    expect(participants.callIds()).toEqual([
      IdentityRpc.CreateTenant,
      ...PLACEMENTS,
      BillingRpc.OpenAccount,
      IdentityRpc.ActivateTenant,
      NotificationsRpc.NotifyUser,
      IdentityRpc.DeactivateTenant,
      BillingRpc.CloseAccount,
      ...REMOVALS,
      IdentityRpc.DiscardTenant,
    ]);
    expect(participants.callIds()).not.toContain(
      NotificationsRpc.WithdrawNotification,
    );
    expect(participants.inputOf(IdentityRpc.DeactivateTenant)).toEqual({
      tenantId: STATE.tenantId,
    });
  });

  describe('when the process dies in the middle', () => {
    it('resumes after the dispatch of the billing account with the same key and opens it once', async () => {
      const participants = new RecordingParticipants();
      const store = new CrashingSagaStore();
      const kit = kitOf(participants, store);
      store.crashBeforeOutcome(OPEN_ACCOUNT_STEP);

      await expect(
        kit.sagas.start(TenantOnboardingSaga, {
          state: STATE,
          sagaId: SAGA_ID,
        }),
      ).rejects.toBeInstanceOf(ProcessDied);
      kit.clock.advance(LEASE_EXPIRED_MS);
      await new SagaRecoveryJob({
        sagas: kit.managerFor('node-b'),
        store: kit.store,
        settings: kit.settings,
        clock: kit.clock,
      }).run();

      expect((await kit.store.get(SAGA_ID))?.status).toBe(SagaStatus.Completed);
      expect(new Set(participants.keysOf(BillingRpc.OpenAccount)).size).toBe(1);
      expect(participants.effectsOf(BillingRpc.OpenAccount)).toBe(1);
      expect(participants.effectsOf(IdentityRpc.ActivateTenant)).toBe(1);
    });

    it('places the tenant once in a directory whose answer was lost in a crash and then finishes the onboarding', async () => {
      const participants = new RecordingParticipants();
      const store = new CrashingSagaStore();
      const kit = kitOf(participants, store);
      store.crashBeforeOutcome(
        PLACEMENTS.indexOf(NotificationsRpc.TenantDirectoryPlace) + 1,
      );

      await expect(
        kit.sagas.start(TenantOnboardingSaga, {
          state: STATE,
          sagaId: SAGA_ID,
        }),
      ).rejects.toBeInstanceOf(ProcessDied);
      kit.clock.advance(LEASE_EXPIRED_MS);
      await new SagaRecoveryJob({
        sagas: kit.managerFor('node-b'),
        store: kit.store,
        settings: kit.settings,
        clock: kit.clock,
      }).run();

      expect((await kit.store.get(SAGA_ID))?.status).toBe(SagaStatus.Completed);
      expect(
        new Set(participants.keysOf(NotificationsRpc.TenantDirectoryPlace))
          .size,
      ).toBe(1);
      for (const placement of PLACEMENTS) {
        expect(participants.effectsOf(placement)).toBe(1);
      }
    });

    it('takes the tenant out of every directory when billing refuses after a crash right after placing it in billing', async () => {
      const participants = new RecordingParticipants();
      participants.answer(
        BillingRpc.OpenAccount,
        RpcOutcome.businessError(BillingErrorCode.PlanNotAvailable),
      );
      const store = new CrashingSagaStore();
      const kit = kitOf(participants, store);
      store.crashAfterDispatch(OPEN_ACCOUNT_STEP - 1);

      await expect(
        kit.sagas.start(TenantOnboardingSaga, {
          state: STATE,
          sagaId: SAGA_ID,
        }),
      ).rejects.toBeInstanceOf(ProcessDied);
      kit.clock.advance(LEASE_EXPIRED_MS);
      await new SagaRecoveryJob({
        sagas: kit.managerFor('node-b'),
        store: kit.store,
        settings: kit.settings,
        clock: kit.clock,
      }).run();

      expect((await kit.store.get(SAGA_ID))?.status).toBe(
        SagaStatus.Compensated,
      );
      for (const removal of REMOVALS) {
        expect(participants.effectsOf(removal)).toBe(1);
      }
      expect(participants.effectsOf(BillingRpc.TenantDirectoryPlace)).toBe(1);
    });

    it('frees the slug it reserved when the process dies right after creating the tenant and billing then refuses', async () => {
      const participants = new RecordingParticipants();
      participants.answer(
        BillingRpc.OpenAccount,
        RpcOutcome.businessError(BillingErrorCode.PlanNotAvailable),
      );
      const store = new CrashingSagaStore();
      const kit = kitOf(participants, store);
      store.crashBeforeOutcome(0);

      await expect(
        kit.sagas.start(TenantOnboardingSaga, {
          state: STATE,
          sagaId: SAGA_ID,
        }),
      ).rejects.toBeInstanceOf(ProcessDied);
      kit.clock.advance(LEASE_EXPIRED_MS);
      await new SagaRecoveryJob({
        sagas: kit.managerFor('node-b'),
        store: kit.store,
        settings: kit.settings,
        clock: kit.clock,
      }).run();

      expect((await kit.store.get(SAGA_ID))?.status).toBe(
        SagaStatus.Compensated,
      );
      expect(participants.effectsOf(IdentityRpc.CreateTenant)).toBe(1);
      expect(participants.inputOf(IdentityRpc.DiscardTenant)).toEqual({
        tenantId: STATE.tenantId,
      });
    });

    it('still discards the tenant when billing refuses after a crash while it opens the account', async () => {
      const participants = new RecordingParticipants();
      participants.answer(
        BillingRpc.OpenAccount,
        RpcOutcome.businessError(BillingErrorCode.PlanNotAvailable),
      );
      const store = new CrashingSagaStore();
      const kit = kitOf(participants, store);
      store.crashAfterDispatch(OPEN_ACCOUNT_STEP);

      await expect(
        kit.sagas.start(TenantOnboardingSaga, {
          state: STATE,
          sagaId: SAGA_ID,
        }),
      ).rejects.toBeInstanceOf(ProcessDied);
      kit.clock.advance(LEASE_EXPIRED_MS);
      await new SagaRecoveryJob({
        sagas: kit.managerFor('node-b'),
        store: kit.store,
        settings: kit.settings,
        clock: kit.clock,
      }).run();

      expect((await kit.store.get(SAGA_ID))?.status).toBe(
        SagaStatus.Compensated,
      );
      expect(participants.effectsOf(IdentityRpc.DiscardTenant)).toBe(1);
      expect(participants.callIds()).not.toContain(IdentityRpc.ActivateTenant);
    });
  });
});
