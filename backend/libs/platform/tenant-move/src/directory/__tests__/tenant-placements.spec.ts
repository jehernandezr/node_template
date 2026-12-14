import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { TenantPlacementStatus } from '@contracts/platform';
import { TenantStatus } from '@platform/sharding';
import {
  InMemoryDirectoryStore,
  PlacementBuilder,
} from '@platform/sharding/test-utils';
import { TenantPlacements } from '../tenant-placements.ts';

const ids = new SequentialIdGenerator();

const TENANT = ids.next().toString();

describe('TenantPlacements', () => {
  it('describes the region, status, ownership, version and each shard with its instance', async () => {
    const directory = new InMemoryDirectoryStore();
    directory.setPlacement(
      PlacementBuilder.aPlacement()
        .withTenantId(TENANT)
        .withRegion('eu')
        .withShardGroup('tasks_shard_0', 'tasks_shard_1')
        .withStatus(TenantStatus.Migrating)
        .withVersion(3)
        .dedicated()
        .build(),
    );
    directory.setInstance('tasks_shard_0', 'db-a');

    await expect(
      new TenantPlacements(directory).describe({ tenantId: TENANT }),
    ).resolves.toEqual({
      tenantId: TENANT,
      placement: {
        region: 'eu',
        status: TenantPlacementStatus.Migrating,
        dedicated: true,
        version: 3,
        shards: [
          { logicalShard: 'tasks_shard_0', instance: 'db-a' },
          { logicalShard: 'tasks_shard_1', instance: null },
        ],
      },
    });
  });

  it('answers a null placement for a tenant the service does not hold', async () => {
    await expect(
      new TenantPlacements(new InMemoryDirectoryStore()).describe({
        tenantId: TENANT,
      }),
    ).resolves.toEqual({ tenantId: TENANT, placement: null });
  });
});
