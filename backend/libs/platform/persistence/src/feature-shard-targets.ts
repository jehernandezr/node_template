import { ShardingError, ShardingErrorCode, ShardKey } from '@platform/sharding';
import type { PersistenceContextProvider } from './context/persistence-context-provider.js';
import type { FeatureShardTargetsOptions } from './model/feature-shard-targets-options.js';
import type { ShardTarget } from './model/shard-target.js';
import type { PersistenceFeature } from './persistence-feature.js';
import type { ShardScope } from './shard-scope.js';
import { ShardTargets } from './shard-targets.js';

/**
 * The target of a request that names a module's sharding declaration instead of a target: the open `ShardScope`
 * wins; without one, the context tenant and, for a user key, the context user.
 */
export class FeatureShardTargets {
  constructor(
    private readonly scope: ShardScope,
    private readonly context: PersistenceContextProvider,
    private readonly options: FeatureShardTargetsOptions,
  ) {}

  /**
   * Derives the target of a feature request.
   * @param feature Sharding declaration of the module.
   * @param source Entity or input of the query, for a declaration that reads its key from it.
   * @returns The target.
   * @throws ShardingError `KeyMissing` without a tenant, without the key the module declares or, with `requireScope`,
   *   without a scope.
   * @throws ShardingError `InvalidConfiguration` for `ShardKey.Custom`, which no target routes.
   */
  targetOf(feature: PersistenceFeature, source?: unknown): ShardTarget {
    const scoped = this.scope.target();
    if (scoped !== undefined) {
      return scoped;
    }
    if (this.options.requireScope) {
      throw new ShardingError(
        ShardingErrorCode.KeyMissing,
        'A ShardScope is required to resolve a shard',
        { details: { requireScope: true } },
      );
    }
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
