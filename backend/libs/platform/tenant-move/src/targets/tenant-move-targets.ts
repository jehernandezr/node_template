import type { TenantMoveRef } from '@contracts/platform';
import { TenantMoveErrorCode } from '../errors/tenant-move-error-code.enum.ts';
import { TenantMoveError } from '../errors/tenant-move.error.ts';
import type { TenantMoveTarget } from './tenant-move-target.ts';

/** The target groups this service knows, from `TENANT_MOVE_TARGETS`. */
export class TenantMoveTargets {
  private readonly byGroup: ReadonlyMap<string, TenantMoveTarget>;

  constructor(
    targets: Readonly<Record<string, { region: string; shard: string }>>,
  ) {
    this.byGroup = new Map(
      Object.entries(targets).map(([group, target]) => [
        group,
        { group, region: target.region, shard: target.shard },
      ]),
    );
  }

  /**
   * The target of a group, or `null` if it is not configured.
   * @param group Group name.
   * @returns The target, or `null`.
   */
  find(group: string): TenantMoveTarget | null {
    return this.byGroup.get(group) ?? null;
  }

  /**
   * Every configured target, in the order of the configuration.
   * @returns The targets.
   */
  all(): readonly TenantMoveTarget[] {
    return [...this.byGroup.values()];
  }

  /**
   * The region group that leads to this service's logical shard, or `null` if none names it.
   * @param region Region of the shard.
   * @param shard Logical shard.
   * @returns The group, or `null`.
   */
  groupOf(region: string, shard: string): string | null {
    for (const target of this.byGroup.values()) {
      if (target.region === region && target.shard === shard) {
        return target.group;
      }
    }
    return null;
  }

  /**
   * Reads the target of a move.
   * @param move Tenant, group and region.
   * @returns The target.
   * @throws TenantMoveError `UnknownTarget` if the group does not exist or its region is not the requested one.
   */
  of(move: TenantMoveRef): TenantMoveTarget {
    const target = this.find(move.targetGroup);
    if (target === null || target.region !== move.targetRegion) {
      throw new TenantMoveError(
        TenantMoveErrorCode.UnknownTarget,
        'The target group is not configured for this region',
        { targetGroup: move.targetGroup, targetRegion: move.targetRegion },
      );
    }
    return target;
  }
}
