import { runUnitClaimsContract } from '@platform/holds/test-utils';
import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  PersistenceFeature,
  PlatformPersistenceMigrations,
} from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import { HoldTables } from '../hold-tables.ts';
import { TypeOrmUnitClaims } from '../stores/typeorm-unit-claims.ts';

jest.setTimeout(180_000);

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('TypeOrmUnitClaims over PostgreSQL', () => {
  const db = new ShardedTestDatabase({
    shard: {
      entities: HoldTables.entities,
      migrations: [
        ...PlatformPersistenceMigrations.shard,
        ...HoldTables.shardMigrations,
      ],
    },
    catalog: { entities: [], migrations: [] },
  });
  let claims: TypeOrmUnitClaims;

  beforeAll(async () => {
    await db.start();
    await db.migrate();
    claims = new TypeOrmUnitClaims(
      db.kitFor(new PersistenceFeature({ entities: HoldTables.entities })),
      new SequentialIdGenerator(),
    );
  });

  afterAll(async () => {
    await db.stop();
  });

  const empty = async (tenantId: string): Promise<TypeOrmUnitClaims> => {
    await db.inTenant(tenantId, () =>
      db.transactions.runInTransaction(async () => {
        const manager = await db.managerFor(tenantId);
        await manager.query('DELETE FROM "unit_claims"');
      }),
    );
    return claims.forTenant(tenantId);
  };

  runUnitClaimsContract('TypeOrmUnitClaims', () =>
    empty(ShardedTestDatabase.TENANT_A),
  );

  it('keeps the units of each tenant apart', async () => {
    const first = await empty(ShardedTestDatabase.TENANT_A);
    const second = await empty(ShardedTestDatabase.TENANT_B);

    await first.claim('show-1', ['A1'], 'booking-1');

    await expect(second.claim('show-1', ['A1'], 'booking-2')).resolves.toEqual(
      [],
    );
  });

  it('adds only the missing units when the same owner claims again', async () => {
    const tenant = await empty(ShardedTestDatabase.TENANT_A);
    await tenant.claim('show-1', ['A1'], 'booking-1');

    await expect(
      tenant.claim('show-1', ['A1', 'A2'], 'booking-1'),
    ).resolves.toEqual([]);
    expect(await tenant.taken('show-1', ['A1', 'A2'])).toEqual(
      new Map([
        ['A1', 'booking-1'],
        ['A2', 'booking-1'],
      ]),
    );
  });

  it('sells a seat once when many buyers confirm it at the same time', async () => {
    const tenant = await empty(ShardedTestDatabase.TENANT_A);

    const results = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        tenant.claim('show-1', ['A1', 'A2'], `booking-${index}`),
      ),
    );

    expect(results.filter((taken) => taken.length === 0)).toHaveLength(1);
    expect((await tenant.taken('show-1', ['A1', 'A2'])).size).toBe(2);
  });
});
