import { FixedClock } from '@platform/kernel/test-utils';
import { TenantStatus } from '@platform/sharding';
import { PlacementBuilder, TestTenants } from '@platform/sharding/test-utils';
import { TypeOrmDirectoryStore } from '../stores/typeorm-directory-store.js';
import { LaggingCatalogEntityManagers } from './utils/lagging-catalog-entity-managers.js';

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
