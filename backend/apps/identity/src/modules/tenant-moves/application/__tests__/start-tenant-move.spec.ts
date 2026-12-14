import { DurationMs } from '@platform/kernel';
import { IdentityErrorCode } from '@contracts/identity';
import { SagaType } from '@contracts/sagas';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { TenantMoveStatus } from '../../domain/tenant-move-status.enum.ts';
import { TenantMoveFixture } from '../../__tests__/utils/index.ts';

const ids = new SequentialIdGenerator();

const { PLATFORM, ACME, SHARED, LOOSE } = TenantMoveFixture;

describe('StartTenantMove', () => {
  const setup = () => new TenantMoveFixture();

  it('records the move and asks for its saga with the move deadline, requested by the platform tenant', async () => {
    const { log, sagas, start } = setup();

    const launch = await start.execute({
      tenantId: ACME,
      targetGroup: 'sa-group-1',
    });

    expect(log.find(launch.moveId)).toMatchObject({
      tenantId: ACME,
      targetGroup: 'sa-group-1',
      targetRegion: 'sa-east-1',
      sagaId: launch.sagaId,
    });
    expect(sagas.started).toEqual([
      {
        sagaId: launch.sagaId,
        tenantId: ACME,
        requestedBy: PLATFORM,
        deadlineMs: 3_600_000,
        saga: {
          type: SagaType.MoveTenant,
          state: {
            moveId: launch.moveId,
            tenantId: ACME,
            targetGroup: 'sa-group-1',
            targetRegion: 'sa-east-1',
            sourceGroup: 'us-group-1',
            sourceRegion: 'us-east-1',
          },
        },
      },
    ]);
  });

  it('records the operator who asked for the move and the reason', async () => {
    const { log, start } = setup();
    const operator = ids.next().toString();

    const launch = await start.execute({
      tenantId: ACME,
      targetGroup: 'sa-group-1',
      requestedBy: operator,
      reason: 'Data residency',
    });

    expect(log.find(launch.moveId)).toMatchObject({
      requestedBy: operator,
      reason: 'Data residency',
    });
  });

  it('offers only the targets whose region is part of the deployment, without the group of the tenant', async () => {
    const { start } = setup();

    await expect(start.targetOptions(ACME)).resolves.toEqual([
      { group: 'sa-group-1', region: 'sa-east-1' },
    ]);
  });

  it('carries the lowercase tenant id to the log and to the saga when the request names it in upper case', async () => {
    const { log, sagas, start } = setup();

    const launch = await start.execute({
      tenantId: ACME.toUpperCase(),
      targetGroup: 'sa-group-1',
    });

    expect(log.find(launch.moveId)?.tenantId).toBe(ACME);
    expect(sagas.started[0]?.tenantId).toBe(ACME);
    expect(sagas.started[0]?.saga.state).toMatchObject({ tenantId: ACME });
  });

  it('refuses a second concurrent move of the tenant, whatever case it names the tenant in', async () => {
    const { start } = setup();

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
    expect(await log.runningFor(LOOSE)).toBeNull();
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

  it('refuses a second move while the saga of the first one is unsettled', async () => {
    const { log, sagas, start } = setup();
    await log.start({
      moveId: 'running-move',
      tenantId: ACME,
      targetGroup: 'sa-group-1',
      targetRegion: 'sa-east-1',
      sagaId: 'running-saga',
      status: TenantMoveStatus.Running,
      startedAt: new Date(new FixedClock().now().getTime() - DurationMs.Hour),
    });
    sagas.unsettled.add('running-saga');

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
      startedAt: new Date(new FixedClock().now().getTime() - DurationMs.Hour),
    });

    const launch = await start.execute({
      tenantId: ACME,
      targetGroup: 'sa-group-1',
    });

    expect(log.find('stale-move')?.status).toBe(TenantMoveStatus.Aborted);
    expect(log.find(launch.moveId)?.status).toBe(TenantMoveStatus.Running);
  });
});
