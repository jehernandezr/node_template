import { ShardingError, ShardingErrorCode, ShardKey } from '@platform/sharding';
import type { PersistenceContextProvider } from './context/persistence-context-provider.js';
import type { ShardTarget } from './model/shard-target.js';
import type { PersistenceFeature } from './persistence-feature.js';
import { ShardTargets } from './shard-targets.js';

/**
 * The target of a request that names a module's sharding declaration instead of a target: the context tenant and,
 * for a user key, the context user.
 */
export class FeatureShardTargets {
  constructor(private readonly context: PersistenceContextProvider) {}

  /**
   * Derives the target of a feature request.
   * @param feature Sharding declaration of the module.
   * @param source Entity or input of the query, for a declaration that reads its key from it.
   * @returns The target.
   * @throws ShardingError `KeyMissing` without a tenant or without the key the module declares.
   * @throws ShardingError `InvalidConfiguration` for `ShardKey.Custom`, which no target routes.
   */
  targetOf(feature: PersistenceFeature, source?: unknown): ShardTarget {
    const ctx = this.context.current();
    if (ctx.tenantId === undefined) {
      throw new ShardingError(
        ShardingErrorCode.KeyMissing,
        'No tenant in the request context',
        { details: { keyKind: feature.sharding.options.key } },
      );
    }
    const key = feature.sharding.keyFor(
      { tenantId: ctx.tenantId, userId: ctx.userId },
      source,
    );
    switch (key.keyKind) {
      case ShardKey.Tenant:
        return ShardTargets.tenant(ctx.tenantId);
      case ShardKey.User:
        return ShardTargets.user({
          userId: key.keyValue ?? '',
          homeTenantId: ctx.tenantId,
        });
      default:
        throw new ShardingError(
          ShardingErrorCode.InvalidConfiguration,
          'ShardKey.Custom has no target',
          { details: { keyKind: key.keyKind } },
        );
    }
  }
}
