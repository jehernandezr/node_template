import type { Clock } from '@platform/kernel';
import type { ShardingStrategy } from '../sharding-strategy.ts';
import type { DirectoryChangeApplier } from './directory-change-applier.ts';
import type { InstanceResolver } from './instance-resolver.ts';
import type { PlacementCache } from './placement-cache.ts';
import type { PlacementInvalidator } from './placement-invalidator.ts';
import type { PlacementLoader } from './placement-loader.ts';
import type { RoutingKeyNormalizer } from './routing-key-normalizer.ts';

/** The parts `ShardRouter` resolves and invalidates with. `ShardRouterAssembler` builds them. */
export interface ShardRouterParts {
  readonly clock: Clock;
  readonly strategy: ShardingStrategy;
  readonly currentRegion: string | undefined;
  /** API URL of each known region, by code. */
  readonly regionUrls: ReadonlyMap<string, string>;
  readonly normalizer: RoutingKeyNormalizer;
  readonly cache: PlacementCache;
  readonly loader: PlacementLoader;
  readonly instances: InstanceResolver;
  readonly invalidator: PlacementInvalidator;
  readonly applier: DirectoryChangeApplier;
}
