import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { PersistenceFeature } from '../persistence-feature.ts';
import { ProbeDatabaseSets } from './utils/samples/probe-database-sets.ts';
import { Probe } from './utils/samples/probe.ts';
import { ProbeEntity } from './utils/samples/probe.entity.ts';
import { ProbeMapper } from './utils/samples/probe.mapper.ts';
import { ProbeRepository } from './utils/samples/probe.repository.ts';
import { ShardedTestDatabase } from './utils/servers/sharded-test-database.ts';

const ids = new SequentialIdGenerator();

jest.setTimeout(180_000);

const ID = ids.next().toString();
const TRACE_ID_PATTERN = /^[0-9a-f]{32}$/;

new ContainerRuntime(process.env).describeIfAvailable(
  'audit trigger and catalog settings',
  () => {
    const db = new ShardedTestDatabase({
      shard: ProbeDatabaseSets.shard,
      catalog: ProbeDatabaseSets.catalog,
    });
    let repository: ProbeRepository;

    beforeAll(async () => {
      await db.start();
      await db.migrate();
      repository = new ProbeRepository(
        db.kitFor(new PersistenceFeature({ entities: [ProbeEntity] })),
        new ProbeMapper(),
      );
    });

    afterAll(async () => {
      await db.stop();
    });

    it('records insert, update, soft delete and hard delete with actor, tenant and trace', async () => {
      await db.inTenant(ShardedTestDatabase.TENANT_A, async () => {
        const saved = await repository.save(new Probe(ID, 'audited', 1, 0));
        await repository.save(saved.rename('renamed'));
        await repository.remove(ID);
      });
      await db.runAs(ShardedTestDatabase.TENANT_A, () =>
        db.transactions.runInTransaction(async () =>
          (await db.managerFor(ShardedTestDatabase.TENANT_A)).delete(
            ProbeEntity,
            { id: ID },
          ),
        ),
      );

      const shard = await db.sources.get({
        logicalShard: ShardedTestDatabase.SHARD_A,
        instance: ShardedTestDatabase.INSTANCE,
      });
      const rows: {
        operation: string;
        actor_id: string;
        tenant_id: string;
        trace_id: string;
      }[] = await shard.query(
        "SELECT operation, actor_id, tenant_id, trace_id FROM audit_log WHERE table_name = 'probes' AND row_id = $1 ORDER BY id",
        [ID],
      );

      expect(rows.map((row) => row.operation)).toEqual([
        'INSERT',
        'UPDATE',
        'UPDATE',
        'DELETE',
      ]);
      expect(rows.every((row) => row.actor_id === 'test-actor')).toBe(true);
      expect(
        rows.every((row) => row.tenant_id === ShardedTestDatabase.TENANT_A),
      ).toBe(true);
      expect(rows.every((row) => TRACE_ID_PATTERN.test(row.trace_id))).toBe(
        true,
      );
    });

    it('rejects a direct change to the audit log', async () => {
      const shard = await db.sources.get({
        logicalShard: ShardedTestDatabase.SHARD_A,
        instance: ShardedTestDatabase.INSTANCE,
      });

      await expect(
        shard.query("UPDATE audit_log SET actor_id = 'x'"),
      ).rejects.toThrow();
    });

    it('keeps synchronize off on every shard and on the catalog', async () => {
      const shard = await db.sources.get({
        logicalShard: ShardedTestDatabase.SHARD_A,
        instance: ShardedTestDatabase.INSTANCE,
      });
      const catalog = await db.catalog.get();

      expect(shard.options.synchronize).toBe(false);
      expect(catalog.options.synchronize).toBe(false);
    });
  },
);
