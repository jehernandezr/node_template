import {
  IdentityErrorCode,
  IdentityCall,
  TenantKind,
  TenantLifecycle,
} from '@contracts/identity';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { CallOutcome } from '@platform/primitives';
import { SagaStatus } from '@platform/saga';
import { SagaEngineKit } from '@platform/saga/test-utils';
import { regionsConfigSchema, ServiceRegions } from '@platform/service';
import {
  TenantMoveTargets,
  tenantMoveConfigSchema,
} from '@platform/tenant-move';
import { IdentitySettings } from '../../../../identity.settings.ts';
import { TenantMoveOptions } from '../tenant-move-options.ts';
import {
  RecordingParticipants,
  StaticAppConfig,
} from '../../../../__tests__/utils/index.ts';
import { IdentitySagas } from '../../../sagas/index.ts';
import { InMemorySagaDirectory } from '../../../sagas/__tests__/utils/index.ts';
import { InMemoryTenantsFacade } from '../../../tenants/__tests__/utils/index.ts';
import { TenantMoveStatus } from '../../domain/tenant-move-status.enum.ts';
import {
  InMemoryTenantMoveLog,
  StaticTenantMoveOrigins,
} from '../../__tests__/utils/index.ts';
import { MoveTenantSaga } from '../sagas/move-tenant/move-tenant.saga.ts';
import { StartTenantMoveUseCase } from '../start-tenant-move.use-case.ts';

const PLATFORM = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a00';
const ACME = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a05';
const SHARED = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a06';
const LOOSE = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a07';

const tenantOf = (id: string, kind: TenantKind) => ({
  id,
  slug: id,
  name: id,
  region: 'us-east-1',
  kind,
  status: TenantLifecycle.Active,
});

describe('StartTenantMove', () => {
  const setup = (participants = new RecordingParticipants()) => {
    const kit = new SagaEngineKit({
      invoker: participants,
      definitions: [new MoveTenantSaga()],
    });
    const log = new InMemoryTenantMoveLog();
    const start = new StartTenantMoveUseCase(
      new InMemoryTenantsFacade()
        .add(tenantOf(ACME, TenantKind.Organization))
        .add(tenantOf(SHARED, TenantKind.SharedCustomers))
        .add(tenantOf(LOOSE, TenantKind.Organization)),
      new TenantMoveTargets({
        'sa-group-1': { region: 'sa-east-1', shard: 'identity_shard_b0' },
        'eu-group-1': { region: 'eu-west-1', shard: 'identity_shard_e0' },
      }),
      new ServiceRegions(
        regionsConfigSchema.parse({
          REGIONS: JSON.stringify(
            ['us-east-1', 'sa-east-1'].map((code) => ({
              code,
              apiBaseUrl: `https://${code}.api.test`,
              issuer: `https://${code}.id.test`,
            })),
          ),
          SERVICE_REGION: 'us-east-1',
        }),
      ),
      log,
      new IdentitySagas(kit.sagas, kit.store, new InMemorySagaDirectory()),
      new SequentialIdGenerator(),
      new FixedClock(),
      new IdentitySettings(
        new StaticAppConfig({ IDENTITY_PLATFORM_TENANT_ID: PLATFORM }),
      ),
      new TenantMoveOptions(
        tenantMoveConfigSchema.parse({ TENANT_MOVE_DEADLINE_MS: '3600000' }),
      ),
      new StaticTenantMoveOrigins()
        .place(ACME, { group: 'us-group-1', region: 'us-east-1' })
        .place(SHARED, { group: 'us-group-1', region: 'us-east-1' }),
    );
    return { kit, log, participants, start };
  };

  it('records the move and runs the saga in the shard of the platform tenant', async () => {
    const { kit, log, participants, start } = setup();

    const launch = await start.execute({
      tenantId: ACME,
      targetGroup: 'sa-group-1',
    });

    const saga = await kit.store.get(launch.sagaId);
    expect(saga).toMatchObject({
      status: SagaStatus.Completed,
      tenantId: PLATFORM,
    });
    expect(saga?.deadlineAt?.getTime()).toBe(
      (saga?.createdAt.getTime() ?? 0) + 3_600_000,
    );
    expect(log.find(launch.moveId)).toMatchObject({
      tenantId: ACME,
      targetGroup: 'sa-group-1',
      targetRegion: 'sa-east-1',
      sagaId: launch.sagaId,
    });
    expect(participants.inputOf(IdentityCall.TenantMoveSync)).toEqual({
      moveId: launch.moveId,
      tenantId: ACME,
      targetGroup: 'sa-group-1',
      targetRegion: 'sa-east-1',
    });
  });

  it('carries the lowercase tenant id to the log and to every step of the saga when the request names it in upper case', async () => {
    const { log, participants, start } = setup();

    const launch = await start.execute({
      tenantId: ACME.toUpperCase(),
      targetGroup: 'sa-group-1',
    });

    expect(log.find(launch.moveId)?.tenantId).toBe(ACME);
    expect(participants.inputOf(IdentityCall.TenantMoveSync)).toMatchObject({
      tenantId: ACME,
    });
  });

  it('refuses a second concurrent move of the tenant, whatever case it names the tenant in', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      IdentityCall.TenantMoveSync,
      CallOutcome.transientFailure('round pending'),
    );
    const { start } = setup(participants);

    const outcomes = await Promise.allSettled([
      start.execute({ tenantId: ACME, targetGroup: 'sa-group-1' }),
      start.execute({
        tenantId: ACME.toUpperCase(),
        targetGroup: 'sa-group-1',
      }),
    ]);

    expect(
      outcomes.filter(({ status }) => status === 'fulfilled'),
    ).toHaveLength(1);
    expect(outcomes.find(({ status }) => status === 'rejected')).toMatchObject({
      reason: { code: IdentityErrorCode.TenantMoveInProgress },
    });
  });

  it('refuses to move a tenant that does not live in one configured shard group, so it could not point back', async () => {
    const { log, start } = setup();

    await expect(
      start.execute({ tenantId: LOOSE, targetGroup: 'sa-group-1' }),
    ).rejects.toMatchObject({ code: IdentityErrorCode.TenantMoveNotMovable });
    expect(await log.runningFor(LOOSE)).toBeUndefined();
  });

  it('refuses to move the shared customers tenant', async () => {
    const { start } = setup();

    await expect(
      start.execute({ tenantId: SHARED, targetGroup: 'sa-group-1' }),
    ).rejects.toMatchObject({ code: IdentityErrorCode.TenantMoveNotMovable });
  });

  it.each(['missing-group', 'eu-group-1'])(
    'refuses the target %s, which is not a group of a region of the deployment',
    async (targetGroup) => {
      const { start } = setup();

      await expect(
        start.execute({ tenantId: ACME, targetGroup }),
      ).rejects.toMatchObject({
        code: IdentityErrorCode.TenantMoveUnknownTarget,
      });
    },
  );

  it('refuses a second move while the first one is still waiting to retry', async () => {
    const participants = new RecordingParticipants();
    participants.answer(
      IdentityCall.TenantMoveSync,
      CallOutcome.transientFailure('round pending'),
    );
    const { start } = setup(participants);
    await start.execute({ tenantId: ACME, targetGroup: 'sa-group-1' });

    await expect(
      start.execute({ tenantId: ACME, targetGroup: 'sa-group-1' }),
    ).rejects.toMatchObject({ code: IdentityErrorCode.TenantMoveInProgress });
  });

  it('refuses a start while another start of the tenant has recorded its move and not yet started its saga', async () => {
    const { log, start } = setup();
    await log.start({
      moveId: 'starting-move',
      tenantId: ACME,
      targetGroup: 'sa-group-1',
      targetRegion: 'sa-east-1',
      sagaId: 'saga-about-to-start',
      status: TenantMoveStatus.Running,
      startedAt: new FixedClock().now(),
    });

    await expect(
      start.execute({ tenantId: ACME, targetGroup: 'sa-group-1' }),
    ).rejects.toMatchObject({ code: IdentityErrorCode.TenantMoveInProgress });
    expect(log.find('starting-move')?.status).toBe(TenantMoveStatus.Running);
  });

  it('closes as aborted a move whose saga never ran and starts the new one', async () => {
    const { log, start } = setup();
    await log.start({
      moveId: 'stale-move',
      tenantId: ACME,
      targetGroup: 'sa-group-1',
      targetRegion: 'sa-east-1',
      sagaId: 'saga-that-never-started',
      status: TenantMoveStatus.Running,
      startedAt: new Date(0),
    });

    const launch = await start.execute({
      tenantId: ACME,
      targetGroup: 'sa-group-1',
    });

    expect(log.find('stale-move')?.status).toBe(TenantMoveStatus.Aborted);
    expect(log.find(launch.moveId)?.status).toBe(TenantMoveStatus.Running);
  });
});
