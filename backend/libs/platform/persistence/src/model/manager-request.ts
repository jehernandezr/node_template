import type { ManagerIntent } from './manager-intent.enum.js';
import type { ShardTarget } from './shard-target.js';

/** What a repository requests from `EntityManagerProvider.run`: the target and the intent. */
export interface ManagerRequest {
  readonly target: ShardTarget;
  readonly intent: ManagerIntent;
}
