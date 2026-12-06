import type { UserRef } from '@contracts/platform';
import type { ShardTargetKind } from './shard-target-kind.enum.js';

/** The data of one tenant: routed by the tenant and filtered by it. */
export interface TenantShardTarget {
  readonly kind: ShardTargetKind.Tenant;
  readonly tenantId: string;
}

/** The data of one user, which has no tenant column: routed in the group of the user's home tenant. */
export interface UserShardTarget {
  readonly kind: ShardTargetKind.User;
  readonly user: UserRef;
}

/** What a query routes by. The repository base derives it; `ShardResolver` turns it into a shard. */
export type ShardTarget = TenantShardTarget | UserShardTarget;
