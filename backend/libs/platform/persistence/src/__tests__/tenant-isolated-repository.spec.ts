import { ShardKey } from '@platform/sharding';
import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.js';
import { OptimisticWriter } from '../optimistic-writer.js';
import { PersistenceFeature } from '../persistence-feature.js';
import { RepositoryKit } from '../repository-kit.js';
import { TenantIsolatedRepository } from '../tenant-isolated-repository.js';
import { StubShardedLayer } from './utils/stub-sharded-layer.js';

const TENANT_A = StubShardedLayer.TENANT_A;
const TENANT_B = StubShardedLayer.TENANT_B;

/** A repository of a tenant table whose read runs a probe query. */
class ProbeRows extends TenantIsolatedRepository {
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  /**
   * Reads the probe rows of the repository tenant.
   * @returns The rows.
   */
  list(): Promise<unknown> {
    return this.read((manager) => manager.query('SELECT 1'));
  }
}

function rowsOver(layer: StubShardedLayer): ProbeRows {
  return new ProbeRows(
    new RepositoryKit(
      new PersistenceFeature({ key: ShardKey.Tenant }),
      layer.provider,
      new OptimisticWriter(),
      layer.context,
      layer.scope,
    ),
  );
}

function sessionTenantCall(tenantId: string): string {
  return `query SELECT set_config($1, $2, true) ${JSON.stringify(['app.tenant_id', tenantId])}`;
}

describe('TenantIsolatedRepository', () => {
  describe('without a tenant in the context, a scope or a pin', () => {
    it('refuses a read, as a write does, instead of binding an empty tenant', async () => {
      const layer = new StubShardedLayer();
      const rows = rowsOver(layer);

      await expect(rows.list()).rejects.toMatchObject({
        code: PersistenceErrorCode.TenantRequired,
      });
      expect(layer.factory.created).toHaveLength(0);
    });
  });

  describe('with a tenant in the context', () => {
    it('reads on the shard of that tenant with it bound in the session', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);

      await rowsOver(layer).list();

      expect(
        layer.dataSource(StubShardedLayer.SHARD_A).runners[0].calls,
      ).toContain(sessionTenantCall(TENANT_A));
    });
  });

  describe('forTenant', () => {
    it('reads on the shard of the pinned tenant and leaves the repository on the context tenant', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);
      const rows = rowsOver(layer);

      await rows.forTenant(TENANT_B).list();
      await rows.list();

      expect(
        layer.dataSource(StubShardedLayer.SHARD_B).runners[0].calls,
      ).toContain(sessionTenantCall(TENANT_B));
      expect(
        layer.dataSource(StubShardedLayer.SHARD_A).runners[0].calls,
      ).toContain(sessionTenantCall(TENANT_A));
    });

    it('refuses an empty tenant', () => {
      const layer = new StubShardedLayer();

      expect(() => rowsOver(layer).forTenant('')).toThrow(
        expect.objectContaining({ code: PersistenceErrorCode.TenantRequired }),
      );
    });
  });

  describe('inside a scope of another tenant', () => {
    it('reads on the scope tenant instead of the context tenant', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);

      await layer.scope.run(
        { tenantId: TENANT_B, keyKind: ShardKey.Tenant },
        () => rowsOver(layer).list(),
      );

      expect(
        layer.dataSource(StubShardedLayer.SHARD_B).runners[0].calls,
      ).toContain(sessionTenantCall(TENANT_B));
    });
  });
});
