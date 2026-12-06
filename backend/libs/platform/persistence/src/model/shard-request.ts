import type { ShardAccess } from '@platform/sharding';
import type { ShardTarget } from './shard-target.js';

/** What is to be resolved: the target and the access intent. */
export interface ShardRequest {
  readonly target: ShardTarget;
  readonly access: ShardAccess;
}
