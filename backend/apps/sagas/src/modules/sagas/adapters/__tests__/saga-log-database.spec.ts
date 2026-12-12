import { FixedClock } from '@platform/kernel/test-utils';
import {
  PersistenceErrorCode,
  ShardLister,
  type CatalogDataSource,
  type ShardDataSources,
  type ShardLocation,
} from '@platform/persistence';
import { SagaLogDatabase } from '../saga-log-database.ts';

class SwitchableLister extends ShardLister {
  reads = 0;

  constructor(public shards: readonly ShardLocation[]) {
    super();
  }

  override list(): Promise<readonly ShardLocation[]> {
    this.reads += 1;
    return Promise.resolve(this.shards);
  }
}

const SHARD_A = { logicalShard: 'sagas_0', instance: 'main' };
const SHARD_B = { logicalShard: 'sagas_1', instance: 'main' };
const ids = Array.from(
  { length: 40 },
  (_, n) => `0193f1c2-0000-7000-8000-${String(n).padStart(12, '0')}`,
);

describe('SagaLogDatabase', () => {
  function setup(shards: readonly ShardLocation[] = [SHARD_A, SHARD_B]) {
    const lister = new SwitchableLister(shards);
    const clock = new FixedClock();
    const opened: ShardLocation[] = [];
    const database = new SagaLogDatabase({
      shards: {
        get: (location: ShardLocation) => {
          opened.push(location);
          return Promise.resolve(location);
        },
      } as unknown as ShardDataSources,
      catalog: {} as CatalogDataSource,
      lister,
      clock,
    });
    return { database, lister, clock, opened };
  }

  it('places a saga on the same shard every time and spreads sagas over every shard', async () => {
    const { database } = setup();

    const first = await Promise.all(ids.map((id) => database.place(id)));
    const again = await Promise.all(ids.map((id) => database.place(id)));

    expect(again).toEqual(first);
    expect(new Set(first.map((shard) => shard.logicalShard))).toEqual(
      new Set([SHARD_A.logicalShard, SHARD_B.logicalShard]),
    );
  });

  it('reads the shard list again only after the refresh period', async () => {
    const { database, lister, clock } = setup([SHARD_A]);
    await database.place(ids[0]);
    lister.shards = [SHARD_B];

    clock.advance(SagaLogDatabase.REFRESH_MS - 1);
    expect(await database.place(ids[0])).toEqual(SHARD_A);

    clock.advance(1);
    expect(await database.place(ids[0])).toEqual(SHARD_B);
    expect(lister.reads).toBe(2);
  });

  it('opens a shard the list did not hold yet by reading the list again', async () => {
    const { database, lister, opened } = setup([SHARD_A]);
    await database.shards();
    lister.shards = [SHARD_A, SHARD_B];

    await database.shard(SHARD_B.logicalShard);

    expect(opened).toEqual([SHARD_B]);
  });

  it('refuses to place a saga or open a shard the set does not have', async () => {
    const { database } = setup([]);

    await expect(database.place(ids[0])).rejects.toMatchObject({
      code: PersistenceErrorCode.ShardsUnavailable,
    });
    await expect(database.shard('missing')).rejects.toMatchObject({
      code: PersistenceErrorCode.ShardsUnavailable,
    });
  });
});
