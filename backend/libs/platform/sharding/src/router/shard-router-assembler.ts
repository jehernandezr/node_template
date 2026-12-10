import { TenantId } from '@platform/kernel';
import { ShardingError } from '../errors/sharding-error.ts';
import { ShardingErrorCode } from '../errors/sharding-error-code.enum.ts';
import { ShardingGuard } from '../errors/sharding-guard.ts';
import { DirectoryChangeApplier } from './directory-change-applier.ts';
import { InstanceResolver } from './instance-resolver.ts';
import { InvalidationLog } from './invalidation-log.ts';
import { PlacementCache } from './placement-cache.ts';
import { PlacementInvalidator } from './placement-invalidator.ts';
import { PlacementLoader } from './placement-loader.ts';
import { RoutingKeyNormalizer } from './routing-key-normalizer.ts';
import { SHARD_ROUTER_DEFAULTS } from './shard-router-defaults.ts';
import type { ShardRouterOptions } from './shard-router-options.ts';
import type { ShardRouterParts } from './shard-router-parts.ts';

/** Validates the `ShardRouter` options and builds its parts with the cross dependencies already wired. */
export class ShardRouterAssembler {
  /**
   * Builds the parts of the router from its options.
   * @param options Router options.
   * @returns The parts.
   * @throws ShardingError `InvalidConfiguration` for an invalid TTL, limit or pattern.
   */
  static assemble(options: ShardRouterOptions): ShardRouterParts {
    const localTtlMs = options.localTtlMs ?? SHARD_ROUTER_DEFAULTS.localTtlMs;
    const sharedTtlMs =
      options.sharedTtlMs ?? SHARD_ROUTER_DEFAULTS.sharedTtlMs;
    const tombstoneTtlMs =
      options.tombstoneTtlMs ?? SHARD_ROUTER_DEFAULTS.tombstoneTtlMs;
    const maxPlacements =
      options.maxPlacements ?? SHARD_ROUTER_DEFAULTS.maxPlacements;
    const maxInstances =
      options.maxInstances ?? SHARD_ROUTER_DEFAULTS.maxInstances;
    const maxKeyLength =
      options.maxKeyLength ?? SHARD_ROUTER_DEFAULTS.maxKeyLength;

    ShardingGuard.instance.nonNegativeFinite('localTtlMs', localTtlMs);
    ShardingGuard.instance.nonNegativeFinite('sharedTtlMs', sharedTtlMs);
    ShardingGuard.instance.nonNegativeFinite('tombstoneTtlMs', tombstoneTtlMs);
    if (tombstoneTtlMs === 0) {
      throw new ShardingError(
        ShardingErrorCode.InvalidConfiguration,
        'tombstoneTtlMs must be a finite number > 0',
        { details: { option: 'tombstoneTtlMs' } },
      );
    }
    ShardingGuard.instance.positiveInteger('maxPlacements', maxPlacements);
    ShardingGuard.instance.positiveInteger('maxInstances', maxInstances);
    ShardingGuard.instance.positiveInteger('maxKeyLength', maxKeyLength);

    const clock = options.clock;
    const onError = options.onCacheError ?? (() => undefined);
    const normalizer = new RoutingKeyNormalizer(
      options.tenantIdPattern ?? TenantId.DEFAULT_PATTERN,
      maxKeyLength,
    );
    const tenantInvalidations = new InvalidationLog(maxPlacements);
    const cache = new PlacementCache(
      { localTtlMs, sharedTtlMs, tombstoneTtlMs, maxPlacements },
      clock,
      options.sharedCache,
      onError,
    );
    const instances = new InstanceResolver(
      options.directory,
      clock,
      localTtlMs,
      maxInstances,
    );
    return {
      clock,
      strategy: options.strategy,
      currentRegion: options.currentRegion ?? null,
      regionUrls: new Map(
        (options.regions ?? []).map((region) => [
          region.code,
          region.apiBaseUrl,
        ]),
      ),
      normalizer,
      cache,
      loader: new PlacementLoader(
        options.directory,
        cache,
        tenantInvalidations,
        clock,
        maxPlacements,
      ),
      instances,
      invalidator: new PlacementInvalidator(
        cache,
        instances,
        tenantInvalidations,
        normalizer,
        options.changes,
        onError,
      ),
      applier: new DirectoryChangeApplier(
        cache,
        instances,
        tenantInvalidations,
        normalizer,
        onError,
      ),
    };
  }
}
