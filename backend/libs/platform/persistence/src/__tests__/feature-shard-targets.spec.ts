import {
  ShardingErrorCode,
  ShardKey,
  type ShardKeyResolver,
} from '@platform/sharding';
import { PersistenceFeature } from '../persistence-feature.js';
import { ShardTargets } from '../shard-targets.js';
import { StubShardedLayer } from './utils/stub-sharded-layer.js';

const TENANT_A = StubShardedLayer.TENANT_A;
const TENANT_B = StubShardedLayer.TENANT_B;
const USER_ID = 'user-1';

/** Answers one fixed account key. */
class AccountKeyResolver implements ShardKeyResolver {
  resolve(): string | undefined {
    return 'account-1';
  }
}

describe('FeatureShardTargets', () => {
  describe('with ShardKey.Tenant', () => {
    it('targets the context tenant', () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);

      const target = layer.features.targetOf(
        new PersistenceFeature({ key: ShardKey.Tenant }),
      );

      expect(target).toEqual(ShardTargets.tenant(TENANT_A));
    });
  });

  describe('with ShardKey.User', () => {
    it('targets the context user in the context tenant', () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A, USER_ID);

      const target = layer.features.targetOf(
        new PersistenceFeature({ key: ShardKey.User }),
      );

      expect(target).toEqual(
        ShardTargets.user({ userId: USER_ID, homeTenantId: TENANT_A }),
      );
    });

    it('rejects a context without a user', () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);

      expect(() =>
        layer.features.targetOf(new PersistenceFeature({ key: ShardKey.User })),
      ).toThrow(
        expect.objectContaining({ code: ShardingErrorCode.KeyMissing }),
      );
    });
  });

  describe('with ShardKey.Custom', () => {
    it('rejects the declaration, which no target routes', () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);
      const feature = new PersistenceFeature({
        key: ShardKey.Custom,
        keyResolver: new AccountKeyResolver(),
      });

      expect(() => layer.features.targetOf(feature, {})).toThrow(
        expect.objectContaining({
          code: ShardingErrorCode.InvalidConfiguration,
        }),
      );
    });
  });

  describe('without a tenant in the context', () => {
    it('rejects with KEY_MISSING', () => {
      const layer = new StubShardedLayer();

      expect(() =>
        layer.features.targetOf(
          new PersistenceFeature({ key: ShardKey.Tenant }),
        ),
      ).toThrow(
        expect.objectContaining({ code: ShardingErrorCode.KeyMissing }),
      );
    });
  });

  describe('with requireScope and no scope', () => {
    it('rejects with KEY_MISSING even when the context has a tenant', () => {
      const layer = new StubShardedLayer(true);
      layer.asTenant(TENANT_A);

      expect(() =>
        layer.features.targetOf(
          new PersistenceFeature({ key: ShardKey.Tenant }),
        ),
      ).toThrow(
        expect.objectContaining({ code: ShardingErrorCode.KeyMissing }),
      );
    });
  });

  describe('inside a scope', () => {
    it('targets the scope tenant instead of the context tenant', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);

      const target = await layer.scope.run(
        { tenantId: TENANT_B, keyKind: ShardKey.Tenant },
        () =>
          Promise.resolve(
            layer.features.targetOf(
              new PersistenceFeature({ key: ShardKey.Tenant }),
            ),
          ),
      );

      expect(target).toEqual(ShardTargets.tenant(TENANT_B));
    });

    it('targets the user of a user scope in its home tenant', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);

      const target = await layer.scope.run(
        { tenantId: TENANT_B, keyKind: ShardKey.User, keyValue: USER_ID },
        () =>
          Promise.resolve(
            layer.features.targetOf(
              new PersistenceFeature({ key: ShardKey.Tenant }),
            ),
          ),
      );

      expect(target).toEqual(
        ShardTargets.user({ userId: USER_ID, homeTenantId: TENANT_B }),
      );
    });
  });
});
