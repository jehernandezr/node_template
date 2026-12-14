import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { TenantMoveStatus } from '../../domain/tenant-move-status.enum.ts';
import { InMemoryTenantMoveLog } from '../../__tests__/utils/index.ts';
import { FinishTenantMoveUseCase } from '../finish-tenant-move.use-case.ts';

const ids = new SequentialIdGenerator();

const MOVE = {
  moveId: ids.next().toString(),
  tenantId: ids.next().toString(),
  targetGroup: 'sa-group-1',
  targetRegion: 'sa-east-1',
};

describe('FinishTenantMove', () => {
  const setup = async () => {
    const clock = new FixedClock();
    const log = new InMemoryTenantMoveLog();
    await log.start({
      ...MOVE,
      sagaId: ids.next().toString(),
      status: TenantMoveStatus.Running,
      startedAt: clock.now(),
    });
    return { clock, log, finish: new FinishTenantMoveUseCase(log, clock) };
  };

  it('records the move as switched from the moment every service points to the target', async () => {
    const { clock, log, finish } = await setup();

    const ack = await finish.execute(MOVE);

    expect(ack).toEqual({ moveId: MOVE.moveId });
    expect(log.find(MOVE.moveId)).toMatchObject({
      status: TenantMoveStatus.Switched,
      switchedAt: clock.now(),
    });
  });

  it('keeps the first instant when the saga repeats the step', async () => {
    const { clock, log, finish } = await setup();
    const first = clock.now();

    await finish.execute(MOVE);
    clock.advance(60_000);
    await finish.execute(MOVE);

    expect(log.find(MOVE.moveId)?.switchedAt).toEqual(first);
  });
});
