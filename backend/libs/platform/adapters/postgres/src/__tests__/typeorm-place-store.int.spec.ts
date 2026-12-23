import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import {
  PersistenceFeature,
  PlatformPersistenceMigrations,
} from '@platform/persistence';
import { ShardedTestDatabase } from '@platform/persistence/test-utils';
import {
  PlaceSamples,
  runPlaceStoreContract,
} from '@platform/places/test-utils';
import type { MigrationInterface, QueryRunner } from 'typeorm';
import { PlaceTables } from '../place-tables.ts';
import { TypeOrmPlaceStore } from '../stores/typeorm-place-store.ts';

jest.setTimeout(180_000);

/** Creates the extensions that the database provisioning creates in the environments. */
class CreatePlaceExtensions1794800001500 implements MigrationInterface {
  readonly name = 'CreatePlaceExtensions1794800001500';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const extension of PlaceTables.extensions) {
      await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "${extension}"`);
    }
  }

  async down(): Promise<void> {}
}

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('TypeOrmPlaceStore over PostgreSQL', () => {
  const ids = new SequentialIdGenerator();
  const db = new ShardedTestDatabase({
    shard: {
      entities: PlaceTables.entities,
      migrations: [
        ...PlatformPersistenceMigrations.shard,
        CreatePlaceExtensions1794800001500,
        ...PlaceTables.shardMigrations,
      ],
    },
    catalog: { entities: [], migrations: [] },
  });
  let store: TypeOrmPlaceStore;

  beforeAll(async () => {
    await db.start();
    await db.migrate();
    store = new TypeOrmPlaceStore(
      db.kitFor(new PersistenceFeature({ entities: PlaceTables.entities })),
    );
  });

  afterAll(async () => {
    await db.stop();
  });

  const empty = async (tenantId: string): Promise<TypeOrmPlaceStore> => {
    await db.inTenant(tenantId, () =>
      db.transactions.runInTransaction(async () => {
        const manager = await db.managerFor(tenantId);
        await manager.query('DELETE FROM "places"');
      }),
    );
    return store.forTenant(tenantId);
  };

  runPlaceStoreContract('TypeOrmPlaceStore', async () => ({
    store: await empty(ShardedTestDatabase.TENANT_A),
    nextId: () => ids.next().toString(),
  }));

  it('finds only the places of the tenant', async () => {
    const first = await empty(ShardedTestDatabase.TENANT_A);
    const second = await empty(ShardedTestDatabase.TENANT_B);
    const places = PlaceSamples.colombia(() => ids.next().toString());
    for (const place of places.all) {
      await first.save(place);
    }

    await expect(
      second.near({
        point: PlaceSamples.BOGOTA_CENTER,
        radiusMeters: 500_000,
        limit: 10,
      }),
    ).resolves.toEqual([]);
    await expect(second.find(places.andino.id)).resolves.toBeNull();
  });
});
