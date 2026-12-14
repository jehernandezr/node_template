import { SteppingClock } from '@platform/kernel/test-utils';
import {
  ShardDataSources,
  ShardResolver,
  ShardTargets,
} from '@platform/persistence';
import {
  FakeDataSourceFactory,
  FakeInstanceEndpointResolver,
} from '@platform/persistence/test-utils';
import {
  ConsistentHashStrategy,
  DirectoryWriteGate,
  PlacementTransition,
  ShardAccess,
  ShardingErrorCode,
  ShardRouter,
  TenantStatus,
  TenantWriteWaiter,
} from '@platform/sharding';
import { PlacementBuilder, TestTenants } from '@platform/sharding/test-utils';
import { TypeOrmDirectoryStore } from '../stores/typeorm-directory-store.ts';
import { LaggingCatalogEntityManagers } from './utils/lagging-catalog-entity-managers.ts';

const SHARD = 'shard-1';
const INSTANCE = 'node-a';
const WRITE_WAIT = { maxWaitMs: 40, pollMs: 10 };

/** The write path of a service over a catalog whose replica lags behind its primary. */
class ProvisioningPath {
  readonly catalog = new LaggingCatalogEntityManagers();
  readonly resolver: ShardResolver;

  constructor() {
    this.catalog.commitInstance(SHARD, INSTANCE);
    this.catalog.replicate();
    const clock = new SteppingClock(WRITE_WAIT.pollMs);
    const directory = new TypeOrmDirectoryStore(this.catalog, clock);
    const router = new ShardRouter({
      strategy: new ConsistentHashStrategy(),
      clock,
      directory,
    });
    this.resolver = new ShardResolver(
      router,
      new ShardDataSources(
        new FakeDataSourceFactory(),
        new FakeInstanceEndpointResolver(),
        clock,
        { idleTtlMs: 60_000 },
      ),
      new TenantWriteWaiter(
        new DirectoryWriteGate(
          router,
          new PlacementTransition(directory, router),
        ),
        clock,
        WRITE_WAIT,
      ),
    );
  }

  /**
   * Places a tenant on the primary, as `TenantPlacer` does when a tenant is created.
   * @param status Status of the placement.
   */
  place(status: TenantStatus): void {
    this.catalog.commitPlacement(
      PlacementBuilder.aPlacement()
        .withTenantId(TestTenants.One)
        .withShardGroup(SHARD)
        .withStatus(status)
        .build(),
    );
  }

  /**
   * Resolves a write of the tenant, as `ProvisionTenant` does.
   * @param tenantId Tenant to write.
   * @returns The logical shard.
   */
  async write(tenantId: string): Promise<string> {
    const handle = await this.resolver.resolve({
      target: ShardTargets.tenant(tenantId),
      access: ShardAccess.Write,
    });
    return handle.resolved.logicalShard;
  }
}

describe('ShardResolver with the write waiter while a tenant is provisioned', () => {
  it('resolves the first write of a tenant placed a moment ago, before the replica holds it', async () => {
    const path = new ProvisioningPath();
    path.place(TenantStatus.Active);

    await expect(path.write(TestTenants.One)).resolves.toBe(SHARD);
  });

  it('still holds the writes of a placed tenant that is moving', async () => {
    const path = new ProvisioningPath();
    path.place(TenantStatus.Migrating);

    await expect(path.write(TestTenants.One)).rejects.toMatchObject({
      code: ShardingErrorCode.TenantMigrating,
    });
  });

  it('rejects a tenant that has no placement as unknown', async () => {
    const path = new ProvisioningPath();

    await expect(path.write(TestTenants.Two)).rejects.toMatchObject({
      code: ShardingErrorCode.UnknownTenant,
    });
  });
});
