import { FixedClock } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { FinishTenantMoveUseCase } from '../../application/finish-tenant-move.use-case.ts';
import { TenantMoveStatus } from '../../domain/tenant-move-status.enum.ts';
import { TenantMoveFixture } from '../../__tests__/utils/index.ts';
import { TenantMovesInternalHandler } from '../tenant-moves.internal.ts';

const MOVE = {
  moveId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f12',
  tenantId: TenantMoveFixture.ACME,
  targetGroup: 'sa-group-1',
  targetRegion: 'sa-east-1',
};

describe('TenantMovesInternalHandler', () => {
  const setup = () => {
    const fixture = new TenantMoveFixture();
    const clock = new FixedClock(new Date('2026-11-24T10:00:00.000Z'));
    const handlers = new TenantMovesInternalHandler(
      new FinishTenantMoveUseCase(fixture.log, clock),
      fixture.start,
    );
    return { clock, fixture, handlers };
  };

  it('answers the last step of the saga with the move it closed', async () => {
    const { clock, fixture, handlers } = setup();
    await fixture.log.start({
      ...MOVE,
      sagaId: '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9f11',
      status: TenantMoveStatus.Running,
      startedAt: clock.now(),
    });

    const result = await handlers.finish(MOVE);

    expect(result).toEqual({
      outcome: RpcOutcome.success({ moveId: MOVE.moveId }),
    });
    expect(fixture.log.find(MOVE.moveId)?.status).toBe(
      TenantMoveStatus.Switched,
    );
  });

  it('starts the move an operator asks for and records who and why', async () => {
    const { fixture, handlers } = setup();
    const operator = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9b01';

    const result = await handlers.start({
      tenantId: TenantMoveFixture.ACME,
      targetGroup: 'sa-group-1',
      requestedBy: operator,
      reason: 'Data residency',
    });

    const launch = await fixture.log.runningFor(TenantMoveFixture.ACME);
    expect(result.outcome).toEqual(
      RpcOutcome.success({ moveId: launch?.moveId, sagaId: launch?.sagaId }),
    );
    expect(launch).toMatchObject({
      requestedBy: operator,
      reason: 'Data residency',
    });
  });

  it('lists the targets of the deployment', async () => {
    const { handlers } = setup();

    await expect(
      handlers.targets({ tenantId: TenantMoveFixture.ACME }),
    ).resolves.toEqual({
      outcome: RpcOutcome.success({
        targets: [{ group: 'sa-group-1', region: 'sa-east-1' }],
      }),
    });
  });
});
