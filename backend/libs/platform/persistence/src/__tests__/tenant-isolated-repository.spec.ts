import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.js';
import { OptimisticWriter } from '../optimistic-writer.js';
import { PersistenceFeature } from '../persistence-feature.js';
import { RepositoryKit } from '../repository-kit.js';
import { TenantIsolatedRepository } from '../tenant-isolated-repository.js';
import { ShardKey } from '@platform/sharding';
import { StubShardedLayer } from './utils/stub-sharded-layer.js';

/** A repository of a tenant table whose read and write run a probe query. */
class ProbeRows extends TenantIsolatedRepository {
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  /**
   * Reads the probe rows of the scope tenant.
   * @returns The rows.
   */
  list(): Promise<unknown> {
    return this.read((manager) => manager.query('SELECT 1'));
  }
}

describe('TenantIsolatedRepository', () => {
  it('refuses a read without a tenant scope, as a write does, instead of binding an empty tenant', async () => {
    const layer = new StubShardedLayer();
    layer.asTenant(StubShardedLayer.TENANT_A);
    const rows = new ProbeRows(
      new RepositoryKit(
        new PersistenceFeature({ key: ShardKey.Tenant }),
        layer.provider,
        new OptimisticWriter(),
        layer.context,
        layer.scope,
      ),
    );

    await expect(rows.list()).rejects.toMatchObject({
      code: PersistenceErrorCode.TenantRequired,
    });
    expect(layer.factory.created).toHaveLength(0);
  });
});
