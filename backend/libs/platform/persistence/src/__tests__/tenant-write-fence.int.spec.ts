import { ContainerRuntime } from '@platform/kernel/test-utils';
import { ShardingErrorCode } from '@platform/sharding';
import { PlacementBuilder } from '@platform/sharding/test-utils';
import type { DataSource } from 'typeorm';
import { PersistenceFeature } from '../persistence-feature.ts';
import { AcrossShards } from '../across-shards.ts';
import { TenantMaintenanceSession } from '../tenant-maintenance-session.ts';
import { TenantWriteFence } from '../tenant-write-fence.ts';
import { ClosableWriteGate } from './utils/doubles/closable-write-gate.ts';
import { CreateTenantWriteFences1794700000002 } from './utils/samples/create-tenant-write-fences.migration.ts';
import { ProbeEntity } from './utils/samples/probe.entity.ts';
import { ProbeDatabaseSets } from './utils/samples/probe-database-sets.ts';
import { Probe } from './utils/samples/probe.ts';
import { ProbeMapper } from './utils/samples/probe.mapper.ts';
import { ProbeRepository } from './utils/samples/probe.repository.ts';
import { ShardedTestDatabase } from './utils/servers/sharded-test-database.ts';

jest.setTimeout(180_000);

const MOVE_ID = '0193f1c2-0000-7000-8000-0000000000e1';
const NEXT_MOVE_ID = '0193f1c2-0000-7000-8000-0000000000e2';
const TENANT_A = ShardedTestDatabase.TENANT_A;
const TENANT_B = ShardedTestDatabase.TENANT_B;
const NEIGHBOUR_OF_A = '0193f1c2-0000-7000-8000-0000000000c3';
const WAIT_LIMIT_MS = 10_000;

/** A promise that the test resolves whenever it wants. */
class Gate {
  open: () => void = () => undefined;
  readonly opened = new Promise<void>((resolve) => {
    this.open = resolve;
  });
}

/** A barrier whose `leave` fails, like a connection that drops when releasing the lock. */
class UnreleasableFence extends TenantWriteFence {
  override leave(): Promise<void> {
    return Promise.reject(new Error('connection lost'));
  }
}

/** Waits until someone is waiting on a shard advisory lock. */
async function untilSomeoneWaitsForALock(shard: DataSource): Promise<void> {
  const deadline = Date.now() + WAIT_LIMIT_MS;
  while (Date.now() < deadline) {
    const waiting: unknown[] = await shard.query(
      "SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND NOT granted",
    );
    if (waiting.length > 0) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('Nobody waited for an advisory lock');
}

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('TenantWriteFence over PostgreSQL', () => {
  const fence = new TenantWriteFence();
  let maintenance: TenantMaintenanceSession;
  const gate = new ClosableWriteGate();
  let db: ShardedTestDatabase;
  let repo: ProbeRepository;
  let sequence = 0;

  const save = (tenantId: string): Promise<Probe> => {
    sequence += 1;
    const id = `0193f1c2-0000-7000-8000-${String(sequence).padStart(12, '0')}`;
    return db.inTenant(tenantId, () => repo.save(new Probe(id, 'probe', 1, 0)));
  };

  const shardA = () =>
    db.sources.get({
      logicalShard: ShardedTestDatabase.SHARD_A,
      instance: ShardedTestDatabase.INSTANCE,
    });

  const holdWrite = (
    held: Gate,
    entered: Gate,
    transactions = db.transactions,
  ): Promise<void> =>
    db.runAs(TENANT_A, () =>
      transactions.runInTransaction(async () => {
        await (await db.managerFor(TENANT_A, transactions)).query('SELECT 1');
        entered.open();
        await held.opened;
      }),
    );

  beforeAll(async () => {
    db = new ShardedTestDatabase({
      shard: {
        ...ProbeDatabaseSets.shard,
        migrations: [
          ...ProbeDatabaseSets.shard.migrations,
          CreateTenantWriteFences1794700000002,
        ],
      },
      catalog: ProbeDatabaseSets.catalog,
      fence,
      writeGate: gate,
    });
    await db.start();
    await db.migrate();
    maintenance = new TenantMaintenanceSession(fence, db.acrossShards);
    repo = new ProbeRepository(
      db.kitFor(new PersistenceFeature({})),
      new ProbeMapper(),
    );
  });

  afterEach(async () => {
    await gate.open(TENANT_A);
    await fence.lowerAny(await shardA(), TENANT_A);
  });

  afterAll(async () => {
    await db.stop();
  });

  it('refuses the writes of a fenced tenant in its shard and lets the other tenants write', async () => {
    await save(TENANT_A);
    await fence.raise(await shardA(), TENANT_A, MOVE_ID);

    await expect(save(TENANT_A)).rejects.toMatchObject({
      code: ShardingErrorCode.TenantMigrating,
      details: { retryAfterSeconds: 1 },
    });
    await expect(save(TENANT_B)).resolves.toMatchObject({ name: 'probe' });
    await expect(fence.raisedBy(await shardA(), TENANT_A)).resolves.toBe(
      MOVE_ID,
    );
  });

  it('admits a transaction through the fence when its first statement binds it, not when it opens', async () => {
    await fence.raise(await shardA(), TENANT_A, MOVE_ID);
    const statements: string[] = [];

    const outcome = db.runAs(TENANT_A, () =>
      db.transactions.runInTransaction(async () => {
        statements.push('opened');
        await db.managerFor(TENANT_A);
        statements.push('bound');
      }),
    );

    await expect(outcome).rejects.toMatchObject({
      code: ShardingErrorCode.TenantMigrating,
    });
    expect(statements).toEqual(['opened']);
    await expect(
      db.runAs(TENANT_A, () =>
        db.transactions.runInTransaction(() => Promise.resolve('empty')),
      ),
    ).resolves.toBe('empty');
  });

  it('keys the fence of a move that names the tenant in upper case like the writes of the tenant', async () => {
    await save(TENANT_A);
    await fence.raise(await shardA(), TENANT_A.toUpperCase(), MOVE_ID);

    await expect(save(TENANT_A)).rejects.toMatchObject({
      code: ShardingErrorCode.TenantMigrating,
    });
    await expect(fence.raisedBy(await shardA(), TENANT_A)).resolves.toBe(
      MOVE_ID,
    );
    await fence.lower(await shardA(), TENANT_A.toUpperCase(), MOVE_ID);
    await expect(fence.raisedBy(await shardA(), TENANT_A)).resolves.toBeNull();
  });

  it('lets a nested write of the tenant its transaction was admitted for through a gate closed meanwhile, so a move waits only for the outer transaction', async () => {
    const nested = db.runAs(TENANT_A, () =>
      db.transactions.runInTransaction(async () => {
        await (await db.managerFor(TENANT_A)).query('SELECT 1');
        await gate.close(TENANT_A);
        return db.transactions.runInTransaction(async () =>
          (await db.managerFor(TENANT_A)).query('SELECT 1 AS done'),
        );
      }),
    );

    await expect(nested).resolves.toEqual([{ done: 1 }]);
    await expect(
      db.runAs(TENANT_A, () =>
        db.transactions.runInTransaction(async () =>
          (await db.managerFor(TENANT_A)).query('SELECT 1'),
        ),
      ),
    ).rejects.toMatchObject({ code: ShardingErrorCode.TenantMigrating });
  });

  it('waits for the writes that already entered before it stands', async () => {
    const held = new Gate();
    const entered = new Gate();
    const slowWrite = holdWrite(held, entered);
    await entered.opened;
    let raised = false;
    const raising = fence.raise(await shardA(), TENANT_A, MOVE_ID).then(() => {
      raised = true;
    });

    await untilSomeoneWaitsForALock(await shardA());
    const raisedWhileWriting = raised;
    held.open();
    await slowWrite;
    await raising;

    expect(raisedWhileWriting).toBe(false);
    expect(raised).toBe(true);
  });

  it('lets the tenant write again once the fence is lowered', async () => {
    await fence.raise(await shardA(), TENANT_A, MOVE_ID);
    await fence.lower(await shardA(), TENANT_A, MOVE_ID);

    await expect(save(TENANT_A)).resolves.toMatchObject({ name: 'probe' });
    await expect(fence.raisedBy(await shardA(), TENANT_A)).resolves.toBeNull();
  });

  it('hands the fence of an earlier move to the move that raises it again, so only that move lowers it', async () => {
    await fence.raise(await shardA(), TENANT_A, MOVE_ID);
    await fence.markSwitched(await shardA(), TENANT_A, MOVE_ID);

    await fence.raise(await shardA(), TENANT_A, NEXT_MOVE_ID);
    await fence.lower(await shardA(), TENANT_A, MOVE_ID);

    await expect(fence.raisedBy(await shardA(), TENANT_A)).resolves.toBe(
      NEXT_MOVE_ID,
    );
    const rows: { switched_at: string | null }[] = await (
      await shardA()
    ).query(
      'SELECT switched_at FROM tenant_write_fences WHERE tenant_id = $1',
      [TENANT_A],
    );
    expect(rows).toEqual([{ switched_at: null }]);
  });

  it('drops the connection whose fence lock could not be released, so a later move does not wait forever', async () => {
    const transactions = db.transactionsWith(new UnreleasableFence());
    await db.runAs(TENANT_A, () =>
      transactions.runInTransaction(async () =>
        (await db.managerFor(TENANT_A, transactions)).query('SELECT 1'),
      ),
    );

    await fence.raise(await shardA(), TENANT_A, MOVE_ID);

    await expect(fence.raisedBy(await shardA(), TENANT_A)).resolves.toBe(
      MOVE_ID,
    );
  });

  describe('maintenance', () => {
    const maintain = async (): Promise<number> =>
      maintenance.run((await shardA()).manager, (manager) =>
        manager.countBy(ProbeEntity, {
          tenantId: TenantWriteFence.unfencedTenant(),
        }),
      );

    it('refuses to run in a shard where a move has not switched yet', async () => {
      await fence.raise(await shardA(), TENANT_A, MOVE_ID);

      await expect(maintain()).rejects.toMatchObject({
        code: ShardingErrorCode.TenantMigrating,
      });
    });

    it('leaves out the rows of a tenant that already moved away', async () => {
      db.directory.setPlacement(
        PlacementBuilder.aPlacement()
          .withTenantId(NEIGHBOUR_OF_A)
          .withShardGroup(ShardedTestDatabase.SHARD_A)
          .build(),
      );
      await save(TENANT_A);
      await save(NEIGHBOUR_OF_A);
      const everyRow = await maintain();
      await fence.raise(await shardA(), TENANT_A, MOVE_ID);
      await fence.markSwitched(await shardA(), TENANT_A, MOVE_ID);
      const tenantRows: unknown[] = await (
        await shardA()
      ).query('SELECT 1 FROM probes WHERE tenant_id = $1', [TENANT_A]);

      const remaining = await maintain();

      expect(remaining).toBeGreaterThan(0);
      expect(remaining).toBe(everyRow - tenantRows.length);
    });

    it('keeps the rows of a tenant that already moved away out of a maintenance delete', async () => {
      db.directory.setPlacement(
        PlacementBuilder.aPlacement()
          .withTenantId(NEIGHBOUR_OF_A)
          .withShardGroup(ShardedTestDatabase.SHARD_A)
          .build(),
      );
      await save(TENANT_A);
      await save(NEIGHBOUR_OF_A);
      await fence.raise(await shardA(), TENANT_A, MOVE_ID);
      await fence.markSwitched(await shardA(), TENANT_A, MOVE_ID);

      await maintenance.run((await shardA()).manager, (manager) =>
        manager.delete(ProbeEntity, {
          tenantId: TenantWriteFence.unfencedTenant(),
        }),
      );

      const left = await (await shardA()).manager.findBy(ProbeEntity, {});
      expect(left.length).toBeGreaterThan(0);
      expect(left.every((row) => row.tenantId === TENANT_A)).toBe(true);
    });

    it('runs a maintenance pass on every shard of the service', async () => {
      await save(TENANT_A);
      await save(TENANT_B);

      const outcome = await maintenance.everyShard((manager) =>
        manager.findBy(ProbeEntity, {
          tenantId: TenantWriteFence.unfencedTenant(),
        }),
      );

      expect(outcome.results.map((result) => result.shard).sort()).toEqual([
        ShardedTestDatabase.SHARD_A,
        ShardedTestDatabase.SHARD_B,
      ]);
      const tenants = AcrossShards.rows(outcome).map((row) => row.tenantId);
      expect(tenants).toEqual(expect.arrayContaining([TENANT_A, TENANT_B]));
    });

    it('makes a move wait for the maintenance that already entered', async () => {
      const held = new Gate();
      const entered = new Gate();
      const running = maintenance.run((await shardA()).manager, async () => {
        entered.open();
        await held.opened;
      });
      await entered.opened;
      let raised = false;
      const raising = fence
        .raise(await shardA(), TENANT_A, MOVE_ID)
        .then(() => {
          raised = true;
        });

      await untilSomeoneWaitsForALock(await shardA());
      const raisedWhileMaintaining = raised;
      held.open();
      await running;
      await raising;

      expect(raisedWhileMaintaining).toBe(false);
      expect(raised).toBe(true);
    });
  });
});
