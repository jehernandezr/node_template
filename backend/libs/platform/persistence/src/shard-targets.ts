import type { UserRef } from '@contracts/platform';
import { ShardKey, type RoutingKey } from '@platform/sharding';
import { ShardTargetKind } from './model/shard-target-kind.enum.js';
import type {
  ShardTarget,
  TenantShardTarget,
  UserShardTarget,
} from './model/shard-target.js';

/** Builds `ShardTarget`s and reads what routing and the session need from them. */
export class ShardTargets {
  /**
   * The target of a tenant's data.
   * @param tenantId Tenant.
   * @returns The target.
   */
  static tenant(tenantId: string): TenantShardTarget {
    return { kind: ShardTargetKind.Tenant, tenantId };
  }

  /**
   * The target of a user's data.
   * @param user User and their home tenant.
   * @returns The target.
   */
  static user(user: UserRef): UserShardTarget {
    return {
      kind: ShardTargetKind.User,
      user: { userId: user.userId, homeTenantId: user.homeTenantId },
    };
  }

  /**
   * The tenant whose placement routes the target: the tenant itself, or the user's home tenant. Its write gate and
   * its relocation fence guard the writes of the target.
   * @param target Target.
   * @returns The routing tenant.
   */
  static routingTenantOf(target: ShardTarget): string {
    return target.kind === ShardTargetKind.Tenant
      ? target.tenantId
      : target.user.homeTenantId;
  }

  /**
   * The key that picks the logical shard inside the routing tenant's group.
   * @param target Target.
   * @returns The routing key.
   */
  static routingKeyOf(target: ShardTarget): RoutingKey {
    return target.kind === ShardTargetKind.Tenant
      ? { keyKind: ShardKey.Tenant }
      : { keyKind: ShardKey.User, keyValue: target.user.userId };
  }

  /**
   * The tenant a transaction bound to the target sets in `app.tenant_id`: the tenant, or none for a user, whose data
   * has no tenant column, so row security shows no tenant rows that routing did not choose.
   * @param target Target.
   * @returns The session tenant, empty for a user.
   */
  static sessionTenantOf(target: ShardTarget): string {
    return target.kind === ShardTargetKind.Tenant ? target.tenantId : '';
  }
}
