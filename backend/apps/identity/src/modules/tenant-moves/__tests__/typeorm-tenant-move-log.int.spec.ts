import { DurationMs } from '@platform/kernel';
import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import type { TenantMove } from '../domain/tenant-move.ts';
import { TenantMoveStatus } from '../domain/tenant-move-status.enum.ts';
import { TenantMoveEntity } from '../adapters/entities/tenant-move.entity.ts';
import { tenantMovesCatalogMigrations } from '../adapters/migrations/index.ts';
import { TypeOrmTenantMoveLog } from '../adapters/typeorm-tenant-move-log.ts';

const ids = new SequentialIdGenerator();
const ID = ids.next().toString();

const NOW = new FixedClock().now();
const ago = (days: number): Date =>
  new Date(NOW.getTime() - days * DurationMs.Day);

let sequence = 0;
const moveOf = (tenantId: string): TenantMove => {
  sequence += 1;
  const suffix = sequence.toString(16).padStart(4, '0');
  return {
    moveId: `0192f1b4-7c3a-7d2e-9a41-5b6c7d8e${suffix}`,
    sagaId: `0192f1b4-7c3a-7d2e-9a41-5b6c7d8f${suffix}`,
    tenantId,
    targetGroup: 'sa-group-1',
    targetRegion: 'sa-east-1',
    status: TenantMoveStatus.Running,
    startedAt: ago(30),
  };
};

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('TypeOrmTenantMoveLog over PostgreSQL', () => {
  jest.setTimeout(180_000);
  const database = new ShardedTestDatabase({
    shard: { entities: [], migrations: [] },
    catalog: {
      entities: [TenantMoveEntity],
      migrations: tenantMovesCatalogMigrations,
    },
  });
  let log: TypeOrmTenantMoveLog;

  beforeAll(async () => {
    await database.start();
    await database.migrate();
    log = new TypeOrmTenantMoveLog(database.catalog);
  });

  afterAll(async () => {
    await database.stop();
  });

  it('keeps the operator who asked for a move and the reason', async () => {
    const move = {
      ...moveOf(ids.next().toString()),
      requestedBy: ids.next().toString(),
      reason: 'Customer asked for data residency in Brazil',
    };

    await log.start(move);

    await expect(log.runningFor(move.tenantId)).resolves.toEqual(move);
  });

  it('keeps one running move per tenant and the first instant of its switch', async () => {
    const tenant = ids.next().toString();
    const move = moveOf(tenant);

    await expect(log.start(move)).resolves.toBe(true);
    await expect(log.start(moveOf(tenant))).resolves.toBe(false);
    await expect(log.start(moveOf(tenant.toUpperCase()))).resolves.toBe(false);
    await log.markSwitched(move.moveId, ago(10));
    await log.markSwitched(move.moveId, ago(9));

    await expect(log.runningFor(tenant)).resolves.toBeNull();
    await expect(log.switchedBefore(ago(8), 50)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          moveId: move.moveId,
          status: TenantMoveStatus.Switched,
          switchedAt: ago(10),
        }),
      ]),
    );
  });

  it('offers first the moves never attempted and then the ones attempted longest ago, and forgets the cleaned ones', async () => {
    const attemptedLately = moveOf(ids.next().toString());
    const attemptedLongAgo = moveOf(ids.next().toString());
    const neverAttempted = moveOf(ids.next().toString());
    const cleaned = moveOf(ids.next().toString());
    const recent = moveOf(ids.next().toString());
    for (const [move, switchedDaysAgo] of [
      [attemptedLately, 20],
      [attemptedLongAgo, 19],
      [neverAttempted, 18],
      [cleaned, 21],
      [recent, 1],
    ] as const) {
      await log.start(move);
      await log.markSwitched(move.moveId, ago(switchedDaysAgo));
    }
    await log.markCleanupAttempted(attemptedLately.moveId, ago(0.1));
    await log.markCleanupAttempted(attemptedLongAgo.moveId, ago(2));
    await log.markCleanedUp(cleaned.moveId);

    const due = await log.switchedBefore(ago(7), 50);
    const ours = due
      .map((move) => move.moveId)
      .filter((moveId) =>
        [
          attemptedLately,
          attemptedLongAgo,
          neverAttempted,
          cleaned,
          recent,
        ].some((move) => move.moveId === moveId),
      );

    expect(ours).toEqual([
      neverAttempted.moveId,
      attemptedLongAgo.moveId,
      attemptedLately.moveId,
    ]);
    expect(
      due.find((move) => move.moveId === attemptedLongAgo.moveId),
    ).toMatchObject({ cleanupAttemptedAt: ago(2) });
  });

  it('closes a running move as aborted and never a switched one', async () => {
    const aborted = moveOf(ID);
    const switched = moveOf(ids.next().toString());
    await log.start(aborted);
    await log.start(switched);
    await log.markSwitched(switched.moveId, ago(30));

    await log.markAborted(aborted.moveId);
    await log.markAborted(switched.moveId);

    await expect(log.runningFor(ID)).resolves.toBeNull();
    await expect(log.switchedBefore(ago(7), 50)).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ moveId: switched.moveId }),
      ]),
    );
  });
});
