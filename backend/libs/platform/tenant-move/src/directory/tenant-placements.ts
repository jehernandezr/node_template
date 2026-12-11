import {
  TenantPlacementStatus,
  type TenantDirectoryDescription,
  type TenantDirectoryRef,
} from '@contracts/platform';
import { TenantStatus, type DirectoryStore } from '@platform/sharding';

/**
 * Where the shard directory of a service routes a tenant, read from its own catalog: the answer of the
 * `<service>.tenant-directory.describe.v1` call the company console reads.
 */
export class TenantPlacements {
  private static readonly STATUS: Readonly<
    Record<TenantStatus, TenantPlacementStatus>
  > = {
    [TenantStatus.Active]: TenantPlacementStatus.Active,
    [TenantStatus.Migrating]: TenantPlacementStatus.Migrating,
  };

  constructor(private readonly directory: DirectoryStore) {}

  /**
   * Describes the placement of a tenant in this service.
   * @param ref Tenant to describe.
   * @returns Its region, status, ownership, version and each logical shard with its instance; a `null` placement
   *   when the service does not hold the tenant.
   */
  async describe(ref: TenantDirectoryRef): Promise<TenantDirectoryDescription> {
    const placement = await this.directory.getPlacement(ref.tenantId);
    if (placement === null) {
      return { tenantId: ref.tenantId, placement: null };
    }
    const shards = await Promise.all(
      placement.shardGroup.map(async (logicalShard) => ({
        logicalShard,
        instance: await this.directory.getInstance(logicalShard),
      })),
    );
    return {
      tenantId: ref.tenantId,
      placement: {
        region: placement.region,
        status: TenantPlacements.STATUS[placement.status],
        dedicated: placement.dedicated,
        version: placement.version,
        shards,
      },
    };
  }
}
