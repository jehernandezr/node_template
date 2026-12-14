import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { ShardingErrorCode } from '@platform/sharding';
import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.ts';
import { PersistenceFeature } from '../persistence-feature.ts';
import { ProbeDatabaseSets } from './utils/samples/probe-database-sets.ts';
import { Probe } from './utils/samples/probe.ts';
import { ProbeMapper } from './utils/samples/probe.mapper.ts';
import { ProbeRepository } from './utils/samples/probe.repository.ts';
import { SessionProbeUsers } from './utils/samples/session-probe-users.ts';
import { ShardedTestDatabase } from './utils/servers/sharded-test-database.ts';

const ids = new SequentialIdGenerator();

jest.setTimeout(180_000);

const TENANT_A = ShardedTestDatabase.TENANT_A;
const TENANT_B = ShardedTestDatabase.TENANT_B;
const PROBE_A = ids.next().toString();
const PROBE_B = ids.next().toString();
const USER_ID = ids.next().toString();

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
        namespace: 'routing',
      });
      await db.start();
      await db.migrate();
      probes = new ProbeRepository(
        db.kitFor(new PersistenceFeature({})),
        new ProbeMapper(),
      );
      users = new SessionProbeUsers(db.kitFor(new PersistenceFeature({})));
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
