import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.ts';
import { RepositoryKit } from '../repository-kit.ts';
import { TenantIsolatedRepository } from '../tenant-isolated-repository.ts';
import { StubShardedLayer } from './utils/doubles/stub-sharded-layer.ts';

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

function sessionTenantCall(tenantId: string): string {
  return `query SELECT set_config($1, $2, true) ${JSON.stringify(['app.tenant_id', tenantId])}`;
}

describe('TenantIsolatedRepository', () => {
  describe('without a tenant in the context, a scope or a pin', () => {
    it('refuses a read, as a write does, instead of binding an empty tenant', async () => {
      const layer = new StubShardedLayer();
      const rows = new ProbeRows(layer.kit());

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

      await new ProbeRows(layer.kit()).list();

      expect(
        layer.dataSource(StubShardedLayer.SHARD_A).runners[0].calls,
      ).toContain(sessionTenantCall(TENANT_A));
    });
  });

  describe('forTenant', () => {
    it('reads on the shard of the pinned tenant and leaves the repository on the context tenant', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);
      const rows = new ProbeRows(layer.kit());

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

      expect(() => new ProbeRows(layer.kit()).forTenant('')).toThrow(
        expect.objectContaining({ code: PersistenceErrorCode.TenantRequired }),
      );
    });
  });

  describe('pinned to another tenant', () => {
    it('reads on the pinned tenant instead of the context tenant', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);

      await new ProbeRows(layer.kit()).forTenant(TENANT_B).list();

      expect(
        layer.dataSource(StubShardedLayer.SHARD_B).runners[0].calls,
      ).toContain(sessionTenantCall(TENANT_B));
    });
  });
});
