import { ShardAccess } from '@platform/sharding';
import { ShardTargets } from '../shard-targets.ts';
import { StubShardedLayer } from './utils/doubles/stub-sharded-layer.ts';

const TENANT_A = StubShardedLayer.TENANT_A;
const TENANT_B = StubShardedLayer.TENANT_B;
const USER_ID = 'user-1';

describe('ShardResolver', () => {
  describe('with a tenant target', () => {
    it('routes each tenant to its own shard, whatever the context says', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);

      const handleA = await layer.resolver.resolve({
        target: ShardTargets.tenant(TENANT_A),
        access: ShardAccess.Read,
      });
      const handleB = await layer.resolver.resolve({
        target: ShardTargets.tenant(TENANT_B),
        access: ShardAccess.Read,
      });

      expect(handleA.resolved.logicalShard).toBe(StubShardedLayer.SHARD_A);
      expect(handleB.resolved.logicalShard).toBe(StubShardedLayer.SHARD_B);
      expect(handleB.dataSource).toBe(
        layer.dataSource(StubShardedLayer.SHARD_B),
      );
    });
  });

  describe('with a user target', () => {
    it('routes to the group of the home tenant, not the context tenant', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);

      const handle = await layer.resolver.resolve({
        target: ShardTargets.user({ userId: USER_ID, homeTenantId: TENANT_B }),
        access: ShardAccess.Read,
      });

      expect(handle.resolved.logicalShard).toBe(StubShardedLayer.SHARD_B);
      expect(handle.resolved.tenantId).toBe(TENANT_B);
    });
  });

  describe('without a request context', () => {
    it('still resolves, because the target names the tenant', async () => {
      const layer = new StubShardedLayer();

      const handle = await layer.resolver.resolve({
        target: ShardTargets.tenant(TENANT_B),
        access: ShardAccess.Write,
      });

      expect(handle.resolved.logicalShard).toBe(StubShardedLayer.SHARD_B);
    });
  });
});
