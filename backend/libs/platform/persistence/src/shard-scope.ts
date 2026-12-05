import { AsyncLocalStorage } from 'node:async_hooks';
import {
  ShardAccess,
  ShardKey,
  ShardingError,
  ShardingErrorCode,
  TransactionShardGuard,
  type ShardRouter,
} from '@platform/sharding';
import type { ShardScopeInit } from './model/shard-scope-init.js';
import type { ShardTarget } from './model/shard-target.js';
import { ShardTargets } from './shard-targets.js';

/**
 * Runs a block on the shard of an explicit key, for the cases of ADR 0023 (for example,
 * the user of another tenant). While the block runs, the repositories route by this key instead of the context.
 */
export class ShardScope {
  private readonly storage = new AsyncLocalStorage<ShardScopeInit>();

  constructor(private readonly router: ShardRouter) {}

  /**
   * Inside a transaction the block must land on the same shard it already touched.
   * @param init Shard key of the block.
   * @param fn Work to run.
   * @returns What `fn` returns.
   * @throws ShardingError `CrossShardTransaction` if there is an open transaction and the key points to another shard.
   */
  async run<T>(init: ShardScopeInit, fn: () => Promise<T>): Promise<T> {
    const guard = TransactionShardGuard.current();
    if (guard !== undefined) {
      const resolved = await this.router.resolve({
        tenantId: init.tenantId,
        keyKind: init.keyKind,
        keyValue: init.keyValue,
        access: ShardAccess.Read,
      });
      guard.touch(resolved.logicalShard);
    }
    return this.storage.run(init, fn);
  }

  /**
   * The key of the block that wraps the call, or `undefined` if there is none.
   * @returns The key, or `undefined`.
   */
  current(): ShardScopeInit | undefined {
    return this.storage.getStore();
  }

  /**
   * The target of the block that wraps the call: its tenant, or the user its key names in their home tenant.
   * @returns The target, or `undefined` outside a block.
   * @throws ShardingError `InvalidConfiguration` for a block keyed by `ShardKey.Custom`, which no target routes.
   * @throws ShardingError `KeyMissing` for a user block without its user.
   */
  target(): ShardTarget | undefined {
    const init = this.current();
    if (init === undefined) {
      return undefined;
    }
    switch (init.keyKind) {
      case ShardKey.Tenant:
        return ShardTargets.tenant(init.tenantId);
      case ShardKey.User:
        if (init.keyValue === undefined || init.keyValue === '') {
          throw new ShardingError(
            ShardingErrorCode.KeyMissing,
            'A user ShardScope needs the user',
            { details: { keyKind: init.keyKind } },
          );
        }
        return ShardTargets.user({
          userId: init.keyValue,
          homeTenantId: init.tenantId,
        });
      default:
        throw new ShardingError(
          ShardingErrorCode.InvalidConfiguration,
          'A ShardScope keyed by ShardKey.Custom has no target',
          { details: { keyKind: init.keyKind } },
        );
    }
  }
}
