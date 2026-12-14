import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import type { EntityManager } from 'typeorm';
import { AdvisoryLock, EntityQueries, OlderThan } from '../entity-queries.ts';
import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.ts';
import { ProbeDatabaseSets } from './utils/samples/probe-database-sets.ts';
import { ProbeEntity } from './utils/samples/probe.entity.ts';
import { ShardedTestDatabase } from './utils/servers/sharded-test-database.ts';

const ids = new SequentialIdGenerator();

jest.setTimeout(180_000);

const ID = ids.next().toString();
const OTHER = ids.next().toString();
const LOCK_SPACE = 0x5051;

new ContainerRuntime(process.env).describeIfAvailable(
  'EntityQueries over PostgreSQL',
  () => {
    const db = new ShardedTestDatabase({
      shard: ProbeDatabaseSets.shard,
      catalog: ProbeDatabaseSets.catalog,
    });
    const tenantId = ShardedTestDatabase.TENANT_A;

    const inTenant = <T>(fn: (manager: EntityManager) => Promise<T>) =>
      db.runAs(tenantId, () =>
        db.transactions.runInTransaction(async () =>
          fn(await db.managerFor(tenantId)),
        ),
      );
    const stored = () =>
      inTenant((manager) => manager.findOneByOrFail(ProbeEntity, { id: ID }));

    beforeAll(async () => {
      await db.start();
      await db.migrate();
    });

    afterAll(async () => {
      await db.stop();
    });

    it('inserts a row only when its key is free', async () => {
      const row = { id: ID, tenantId, name: 'first', priority: 3 };

      await expect(
        inTenant((manager) =>
          EntityQueries.insertIfAbsent(manager, ProbeEntity, row),
        ),
      ).resolves.toBe(true);
      await expect(
        inTenant((manager) =>
          EntityQueries.insertIfAbsent(manager, ProbeEntity, {
            ...row,
            name: 'second',
          }),
        ),
      ).resolves.toBe(false);
      expect((await stored()).name).toBe('first');
    });

    it('merges a conflicting row as asked and bumps its version', async () => {
      const before = await stored();
      const upsert = (
        priority: number,
        options: Omit<
          Parameters<typeof EntityQueries.upsert<ProbeEntity>>[3],
          'conflict'
        >,
      ) =>
        inTenant((manager) =>
          EntityQueries.upsert(
            manager,
            ProbeEntity,
            { id: ID, tenantId, name: 'renamed', priority },
            { conflict: ['id'], ...options },
          ),
        );

      await expect(
        upsert(0, { increment: { priority: 2 }, returning: ['priority'] }),
      ).resolves.toEqual([{ priority: 5 }]);
      await upsert(1, { greatest: ['priority'] });
      expect((await stored()).priority).toBe(5);
      await upsert(4, { accumulate: ['priority'], overwrite: ['name'] });

      const after = await stored();
      expect(after.priority).toBe(9);
      expect(after.name).toBe('renamed');
      expect(after.version).toBe((before.version ?? 0) + 3);
    });

    it('inserts through the upsert when the key is free', async () => {
      await expect(
        inTenant((manager) =>
          EntityQueries.upsert(
            manager,
            ProbeEntity,
            { id: OTHER, tenantId, name: 'new', priority: 7 },
            { conflict: ['id'], increment: { priority: 1 }, returning: ['id'] },
          ),
        ),
      ).resolves.toEqual([{ id: OTHER }]);
    });

    it('updates a conflicting row only when it matches a condition', async () => {
      const guarded = (
        when: Parameters<typeof EntityQueries.upsert<ProbeEntity>>[3]['when'],
      ) =>
        inTenant((manager) =>
          EntityQueries.upsert(
            manager,
            ProbeEntity,
            { id: OTHER, tenantId, name: 'guarded', priority: 0 },
            { conflict: ['id'], overwrite: ['name'], when, returning: ['id'] },
          ),
        );

      await expect(
        guarded([{ name: 'absent' }, { updatedAt: new OlderThan(3_600_000) }]),
      ).resolves.toEqual([]);
      await expect(
        guarded([
          { name: 'absent' },
          { name: 'new', updatedAt: new OlderThan(0) },
        ]),
      ).resolves.toEqual([{ id: OTHER }]);
    });

    it('changes a property only when the new row advances past the stored one', async () => {
      const advance = (priority: number, name: string) =>
        inTenant((manager) =>
          EntityQueries.upsert(
            manager,
            ProbeEntity,
            { id: OTHER, tenantId, name, priority },
            {
              conflict: ['id'],
              advanced: { by: 'priority', overwrite: ['name'] },
              greatest: ['priority'],
              returning: ['name', 'priority'],
            },
          ),
        );

      await expect(advance(100, 'ahead')).resolves.toEqual([
        { name: 'ahead', priority: 100 },
      ]);
      await expect(advance(50, 'behind')).resolves.toEqual([
        { name: 'ahead', priority: 100 },
      ]);
    });

    it('groups, counts and sums the rows of a table', async () => {
      await expect(
        inTenant((manager) =>
          EntityQueries.aggregate(manager, ProbeEntity, {
            where: { tenantId },
            groupBy: ['name'],
            count: { rows: {}, high: { priority: 100 } },
            sum: { total: 'priority' },
          }),
        ),
      ).resolves.toEqual([
        { name: 'ahead', rows: '1', high: '1', total: '100' },
        { name: 'renamed', rows: '1', high: '0', total: '9' },
      ]);
    });

    it('updates without touching the version or the update date', async () => {
      const before = await stored();

      await expect(
        inTenant((manager) =>
          EntityQueries.updateQuietly(
            manager,
            ProbeEntity,
            [
              { id: ID, priority: 0 },
              { id: ID, name: 'renamed' },
            ],
            { priority: 11 },
          ),
        ),
      ).resolves.toBe(1);

      const after = await stored();
      expect(after.priority).toBe(11);
      expect(after.version).toBe(before.version);
      expect(after.updatedAt).toEqual(before.updatedAt);
    });

    it('takes a transaction advisory lock', async () => {
      await expect(
        inTenant((manager) =>
          EntityQueries.lock(manager, AdvisoryLock.inSpace(LOCK_SPACE, ID), {
            transaction: true,
          }),
        ),
      ).resolves.toBeUndefined();
    });

    it('rejects a property without a column', async () => {
      await expect(
        inTenant((manager) =>
          EntityQueries.upsert(
            manager,
            ProbeEntity,
            { id: ID, tenantId, name: 'x', priority: 1 },
            { conflict: ['missing' as keyof ProbeEntity & string] },
          ),
        ),
      ).rejects.toMatchObject({ code: PersistenceErrorCode.InvalidConfig });
    });
  },
);
