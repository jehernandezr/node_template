import { FixedClock } from '@platform/kernel/test-utils';
import { DirectoryWriteResult, TenantStatus } from '@platform/sharding';
import { PlacementBuilder, TestTenants } from '@platform/sharding/test-utils';
import { TypeOrmDirectoryStore } from '../stores/typeorm-directory-store.js';
import { LaggingCatalogEntityManagers } from './utils/lagging-catalog-entity-managers.js';
import { LockRecordingCatalog } from './utils/lock-recording-catalog.js';

const SHARD = 'shard-1';
const INSTANCE = 'node-a';

function placed() {
  return PlacementBuilder.aPlacement()
    .withTenantId(TestTenants.One)
    .withShardGroup(SHARD)
    .withStatus(TenantStatus.Active)
    .build();
}

describe('TypeOrmDirectoryStore reads', () => {
  it('finds a placement committed on the primary before the replica applied it', async () => {
    const catalog = new LaggingCatalogEntityManagers();
    catalog.commitPlacement(placed());

    await expect(
      new TypeOrmDirectoryStore(catalog, new FixedClock()).getPlacement(
        TestTenants.One,
      ),
    ).resolves.toEqual(placed());
    expect(catalog.reads).toEqual(['replica', 'primary']);
  });

  it('answers from the replica alone once it holds the placement', async () => {
    const catalog = new LaggingCatalogEntityManagers();
    catalog.commitPlacement(placed());
    catalog.replicate();

    await expect(
      new TypeOrmDirectoryStore(catalog, new FixedClock()).getPlacement(
        TestTenants.One,
      ),
    ).resolves.toEqual(placed());
    expect(catalog.reads).toEqual(['replica']);
  });

  it('reports a tenant missing on both nodes as absent', async () => {
    const catalog = new LaggingCatalogEntityManagers();

    await expect(
      new TypeOrmDirectoryStore(catalog, new FixedClock()).getPlacement(
        TestTenants.Two,
      ),
    ).resolves.toBeUndefined();
    expect(catalog.reads).toEqual(['replica', 'primary']);
  });

  it('finds a shard instance registered on the primary before the replica applied it', async () => {
    const catalog = new LaggingCatalogEntityManagers();
    catalog.commitInstance(SHARD, INSTANCE);

    await expect(
      new TypeOrmDirectoryStore(catalog, new FixedClock()).getInstance(SHARD),
    ).resolves.toBe(INSTANCE);
  });

  it('reads only the primary when told to', async () => {
    const catalog = new LaggingCatalogEntityManagers();
    catalog.commitPlacement(placed());

    await expect(
      new TypeOrmDirectoryStore(catalog, new FixedClock(), {
        readPrimary: true,
      }).getPlacement(TestTenants.One),
    ).resolves.toEqual(placed());
    expect(catalog.reads).toEqual(['primary']);
  });
});

describe('TypeOrmDirectoryStore deletePlacement', () => {
  it('takes the shard locks of the stored group and the tenant row lock before it deletes', async () => {
    const catalog = new LockRecordingCatalog();
    catalog.store(placed());

    await expect(
      new TypeOrmDirectoryStore(catalog, new FixedClock()).deletePlacement(
        TestTenants.One,
        placed().version,
      ),
    ).resolves.toBe(DirectoryWriteResult.Written);
    expect(catalog.steps).toEqual([
      `lock shards ${SHARD}`,
      'lock tenant',
      'delete',
    ]);
  });

  it('deletes nothing when the stored version is not the expected one', async () => {
    const catalog = new LockRecordingCatalog();
    catalog.store(placed());

    await expect(
      new TypeOrmDirectoryStore(catalog, new FixedClock()).deletePlacement(
        TestTenants.One,
        placed().version + 1,
      ),
    ).resolves.toBe(DirectoryWriteResult.VersionConflict);
    expect(catalog.steps).toEqual([]);
  });
});
