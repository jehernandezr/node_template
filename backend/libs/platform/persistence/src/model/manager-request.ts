import type { PersistenceFeature } from '../persistence-feature.js';
import type { ManagerIntent } from './manager-intent.enum.js';
import type { ShardTarget } from './shard-target.js';

/** A request that names its target. */
export interface TargetManagerRequest {
  readonly target: ShardTarget;
  readonly intent: ManagerIntent;
}

/** A request that names the module's sharding declaration; `FeatureShardTargets` derives its target. */
export interface FeatureManagerRequest {
  readonly feature: PersistenceFeature;
  readonly source?: unknown;
  readonly intent: ManagerIntent;
}

/** What a repository requests from `EntityManagerProvider.run`. */
export type ManagerRequest = TargetManagerRequest | FeatureManagerRequest;
