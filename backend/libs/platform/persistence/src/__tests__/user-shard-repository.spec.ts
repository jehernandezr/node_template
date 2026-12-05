import { ShardKey } from '@platform/sharding';
import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.js';
import type { ShardTarget } from '../model/shard-target.js';
import { OptimisticWriter } from '../optimistic-writer.js';
import { PersistenceFeature } from '../persistence-feature.js';
import { RepositoryKit } from '../repository-kit.js';
import { ShardTargets } from '../shard-targets.js';
import { UserShardRepository } from '../user-shard-repository.js';
import { StubShardedLayer } from './utils/stub-sharded-layer.js';

const TENANT_A = StubShardedLayer.TENANT_A;
const TENANT_B = StubShardedLayer.TENANT_B;
const USER_ID = 'user-1';

/** A user repository whose read runs a probe query, with a view pinned to a target for the anonymous flows. */
class ProbeUsers extends UserShardRepository {
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  /**
   * Reads the probe rows of the repository user.
   * @returns The rows.
   */
  list(): Promise<unknown> {
    return this.read((manager) => manager.query('SELECT 1'));
  }

  /**
   * A view on the given target.
   * @param target Target of the view.
   * @returns The view.
   */
  on(target: ShardTarget): ProbeUsers {
    return this.pin(target);
  }
}

function usersOver(layer: StubShardedLayer): ProbeUsers {
  return new ProbeUsers(
    new RepositoryKit(
      new PersistenceFeature({ key: ShardKey.User }),
      layer.provider,
      new OptimisticWriter(),
      layer.context,
      layer.scope,
    ),
  );
}

describe('UserShardRepository', () => {
  describe('forUser', () => {
    it('reads on the shard of the user home tenant, not the context tenant', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A, USER_ID);

      await usersOver(layer)
        .forUser({ userId: USER_ID, homeTenantId: TENANT_B })
        .list();

      expect(layer.dataSource(StubShardedLayer.SHARD_B).runners).toHaveLength(
        1,
      );
    });

    it('refuses a reference without a home tenant', () => {
      const layer = new StubShardedLayer();

      expect(() =>
        usersOver(layer).forUser({ userId: USER_ID, homeTenantId: '' }),
      ).toThrow(
        expect.objectContaining({ code: PersistenceErrorCode.UserRequired }),
      );
    });
  });

  describe('without a pin or a scope', () => {
    it('refuses to use the context user and fails with USER_REQUIRED', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A, USER_ID);

      await expect(usersOver(layer).list()).rejects.toMatchObject({
        code: PersistenceErrorCode.UserRequired,
      });
      expect(layer.factory.created).toHaveLength(0);
    });
  });

  describe('pinned to a tenant target', () => {
    it('reads on that tenant shard', async () => {
      const layer = new StubShardedLayer();

      await usersOver(layer).on(ShardTargets.tenant(TENANT_B)).list();

      expect(layer.dataSource(StubShardedLayer.SHARD_B).runners).toHaveLength(
        1,
      );
    });
  });

  describe('inside a user scope', () => {
    it('reads on the scope user shard', async () => {
      const layer = new StubShardedLayer();
      layer.asTenant(TENANT_A);

      await layer.scope.run(
        { tenantId: TENANT_B, keyKind: ShardKey.User, keyValue: USER_ID },
        () => usersOver(layer).list(),
      );

      expect(layer.dataSource(StubShardedLayer.SHARD_B).runners).toHaveLength(
        1,
      );
    });
  });
});
