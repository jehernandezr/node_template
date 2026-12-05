import { ContainerRuntime } from '@platform/kernel/test-utils';
import { ShardingErrorCode, ShardKey } from '@platform/sharding';
import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.js';
import { PersistenceFeature } from '../persistence-feature.js';
import { ProbeDatabaseSets } from './utils/probe-database-sets.js';
import { Probe } from './utils/probe.js';
import { ProbeMapper } from './utils/probe.mapper.js';
import { ProbeRepository } from './utils/probe.repository.js';
import { SessionProbeUsers } from './utils/session-probe-users.js';
import { ShardedTestDatabase } from './utils/sharded-test-database.js';

jest.setTimeout(180_000);

const TENANT_A = ShardedTestDatabase.TENANT_A;
const TENANT_B = ShardedTestDatabase.TENANT_B;
const PROBE_A = '0193f1c2-0000-7000-8000-0000000001a1';
const PROBE_B = '0193f1c2-0000-7000-8000-0000000001b1';
const USER_ID = '0193f1c2-0000-7000-8000-0000000001c1';

new ContainerRuntime(process.env).describeIfAvailable(
  'repository routing by the context tenant and the forTenant and forUser pins over two shards',
  () => {
    let db: ShardedTestDatabase;
    let probes: ProbeRepository;
    let users: SessionProbeUsers;

    beforeAll(async () => {
      db = new ShardedTestDatabase({
        shard: ProbeDatabaseSets.shard,
        catalog: ProbeDatabaseSets.catalog,
        requireScope: true,
        namespace: 'routing',
      });
      await db.start();
      await db.migrate();
      probes = new ProbeRepository(
        db.kitFor(new PersistenceFeature({ key: ShardKey.Tenant })),
        new ProbeMapper(),
      );
      users = new SessionProbeUsers(
        db.kitFor(new PersistenceFeature({ key: ShardKey.User })),
      );
      await db.runAs(TENANT_A, () =>
        probes.save(new Probe(PROBE_A, 'shared name', 1, 0)),
      );
      await db.runAs(TENANT_B, () =>
        probes.save(new Probe(PROBE_B, 'shared name', 2, 0)),
      );
    });

    afterAll(async () => {
      await db.stop();
    });

    describe('a tenant repository without a scope', () => {
      it('reads only the rows of the context tenant', async () => {
        const [byName, otherTenantsRow] = await db.runAs(TENANT_A, () =>
          Promise.all([
            probes.findByName('shared name'),
            probes.findById(PROBE_B),
          ]),
        );

        expect(byName).toMatchObject({ id: PROBE_A, priority: 1 });
        expect(otherTenantsRow).toBeNull();
      });

      it('runs on the shard of the context tenant with that tenant in the session', async () => {
        await expect(db.runAs(TENANT_B, () => probes.where())).resolves.toEqual(
          { database: db.shardB, tenant: TENANT_B },
        );
      });
    });

    describe('forTenant', () => {
      it('routes, filters and binds the pinned tenant while the repository itself keeps the context tenant', async () => {
        const [pinned, ambient, found] = await db.runAs(TENANT_A, () =>
          Promise.all([
            probes.forTenant(TENANT_B).where(),
            probes.where(),
            probes.forTenant(TENANT_B).findById(PROBE_B),
          ]),
        );

        expect(pinned).toEqual({ database: db.shardB, tenant: TENANT_B });
        expect(ambient).toEqual({ database: db.shardA, tenant: TENANT_A });
        expect(found).toMatchObject({ id: PROBE_B });
      });

      it('rejects another shard inside a transaction bound to the context tenant with CROSS_SHARD_TX', async () => {
        await expect(
          db.runAs(TENANT_A, () =>
            db.transactions.runInTransaction(async () => {
              await probes.findById(PROBE_A);
              return probes.forTenant(TENANT_B).findById(PROBE_B);
            }),
          ),
        ).rejects.toMatchObject({
          code: ShardingErrorCode.CrossShardTransaction,
        });
      });
    });

    describe('forUser', () => {
      it('routes a user whose home tenant lives on the second shard there, while the active tenant is the first', async () => {
        const where = await db.runAs(TENANT_A, () =>
          users.forUser({ userId: USER_ID, homeTenantId: TENANT_B }).where(),
        );

        expect(where).toEqual({ database: db.shardB, tenant: '' });
      });

      it('fails with USER_REQUIRED without a user, whatever the context tenant', async () => {
        await expect(
          db.runAs(TENANT_A, () => users.where()),
        ).rejects.toMatchObject({ code: PersistenceErrorCode.UserRequired });
      });
    });
  },
);
