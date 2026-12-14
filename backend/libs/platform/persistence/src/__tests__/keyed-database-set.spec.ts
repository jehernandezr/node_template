import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RecordingLogger } from '@platform/observability/test-utils';
import type { EntityManager } from 'typeorm';
import { CatalogDataSource } from '../catalog-data-source.ts';
import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.ts';
import { KeyedDatabaseSet } from '../keyed-database-set.ts';
import type { ShardLocation } from '../model/shard-location.ts';
import { ShardDataSources } from '../shard-data-sources.ts';
import { FakeDataSourceFactory } from './utils/doubles/fake-data-source-factory.ts';
import { FakeInstanceEndpointResolver } from './utils/doubles/fake-instance-endpoint-resolver.ts';
import { InMemoryKeyRouteStore } from './utils/doubles/in-memory-key-route-store.ts';
import { StaticShardLister } from './utils/doubles/static-shard-lister.ts';
import type { StubDataSource } from './utils/doubles/stub-data-source.ts';

const SHARD_A = { logicalShard: 'keys_0', instance: 'main' };
const SHARD_B = { logicalShard: 'keys_1', instance: 'main' };
const ids = new SequentialIdGenerator();
const KEYS = Array.from({ length: 40 }, () => ids.next().toString());

function shardOf(manager: EntityManager): Promise<string> {
  return Promise.resolve((manager.connection as StubDataSource).label);
}

describe('KeyedDatabaseSet', () => {
  function setup(shards: readonly ShardLocation[] = [SHARD_A, SHARD_B]) {
    const factory = new FakeDataSourceFactory();
    const endpoints = new FakeInstanceEndpointResolver();
    const clock = new FixedClock();
    const lister = new StaticShardLister(shards);
    const routes = new InMemoryKeyRouteStore();
    const set = new KeyedDatabaseSet({
      shards: new ShardDataSources(factory, endpoints, clock, {
        idleTtlMs: 60_000,
      }),
      catalog: new CatalogDataSource(factory, endpoints, {
        DB_CATALOG_NAME: 'keys_catalog',
        DB_CATALOG_INSTANCE: 'main',
      }),
      lister,
      routes,
      clock,
      logger: new RecordingLogger(),
    });
    return { set, lister, clock, routes };
  }

  it('places every key on one shard, records its route and spreads keys over every shard', async () => {
    const { set, routes } = setup();

    const placed = await Promise.all(
      KEYS.map((key) => set.place(key, shardOf)),
    );

    expect([...routes.routes.values()]).toEqual(placed);
    expect(new Set(placed)).toEqual(
      new Set([SHARD_A.logicalShard, SHARD_B.logicalShard]),
    );
  });

  it('reads and writes a key on the shard it was placed on', async () => {
    const { set } = setup();
    const placed = await set.place(KEYS[0], shardOf);

    expect(await set.read(KEYS[0], shardOf)).toBe(placed);
    expect(await set.write(KEYS[0], shardOf)).toBe(placed);
  });

  it('keeps a key on its recorded shard after the shard list changes', async () => {
    const { set, lister, clock, routes } = setup([SHARD_A]);
    await set.place(KEYS[0], shardOf);
    lister.shards = [SHARD_A, SHARD_B];
    clock.advance(KeyedDatabaseSet.REFRESH_MS);
    routes.routes.set(KEYS[1], SHARD_A.logicalShard);

    expect(await set.write(KEYS[0], shardOf)).toBe(SHARD_A.logicalShard);
    expect(await set.read(KEYS[1], shardOf)).toBe(SHARD_A.logicalShard);
  });

  it('asks the route store once per key and remembers the answer', async () => {
    const { set, routes } = setup();
    routes.routes.set(KEYS[0], SHARD_B.logicalShard);

    await set.read(KEYS[0], shardOf);
    await set.write(KEYS[0], shardOf);

    expect(routes.finds).toBe(1);
  });

  it('reads the shard list again only after the refresh period', async () => {
    const { set, lister, clock } = setup([SHARD_A]);
    expect(await set.read(KEYS[0], shardOf)).toBe(SHARD_A.logicalShard);
    lister.shards = [SHARD_B];

    clock.advance(KeyedDatabaseSet.REFRESH_MS - 1);
    expect(await set.read(KEYS[0], shardOf)).toBe(SHARD_A.logicalShard);

    clock.advance(1);
    expect(await set.read(KEYS[0], shardOf)).toBe(SHARD_B.logicalShard);
    expect(lister.reads).toBe(2);
  });

  it('reads the shard list again to open a recorded shard it did not list yet', async () => {
    const { set, lister, routes } = setup([SHARD_A]);
    await set.read(KEYS[0], shardOf);
    lister.shards = [SHARD_A, SHARD_B];
    routes.routes.set(KEYS[1], SHARD_B.logicalShard);

    expect(await set.read(KEYS[1], shardOf)).toBe(SHARD_B.logicalShard);
  });

  it('forgets the routes of deleted keys', async () => {
    const { set, routes } = setup();
    await set.place(KEYS[0], shardOf);

    await set.forget([KEYS[0]]);

    expect(routes.routes.has(KEYS[0])).toBe(false);
    await set.read(KEYS[0], shardOf);
    expect(routes.finds).toBe(1);
  });

  it('runs on every shard of the set', async () => {
    const { set } = setup();

    const outcome = await set.everyShard(shardOf);

    expect(outcome.results.map((result) => result.value)).toEqual([
      SHARD_A.logicalShard,
      SHARD_B.logicalShard,
    ]);
  });

  it('refuses a key when the set has no shard', async () => {
    const { set, routes } = setup([]);

    await expect(set.place(KEYS[0], shardOf)).rejects.toMatchObject({
      code: PersistenceErrorCode.ShardsUnavailable,
    });
    routes.routes.set(KEYS[1], 'missing');
    await expect(set.read(KEYS[1], shardOf)).rejects.toMatchObject({
      code: PersistenceErrorCode.ShardsUnavailable,
    });
  });
});
