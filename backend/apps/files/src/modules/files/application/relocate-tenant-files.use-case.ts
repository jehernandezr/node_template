import { Injectable } from '@nestjs/common';
import type { TenantMoveRef } from '@contracts/platform';
import { RegionFileCopier } from '@platform/files';
import { ServiceRegions } from '@platform/service';

/**
 * Takes a tenant's bytes along when a move changes its region; a move between shards of one region leaves them where
 * they are, since every shard of a region shares its bucket. The tenant's objects live under `<tenantId>/`. The source
 * region's service runs every step: it copies while the rows sync and once more after they are frozen, drops the copy
 * when the move aborts, and drops its own bytes when the move cleans up the source after the grace period or the tenant
 * is erased.
 */
@Injectable()
export class RelocateTenantFilesUseCase {
  constructor(
    private readonly copier: RegionFileCopier,
    private readonly regions: ServiceRegions,
  ) {}

  /**
   * Copies the tenant's bytes to the target region; what is already there is skipped.
   * @param move The move.
   * @returns How many objects were copied.
   */
  async copy(move: TenantMoveRef): Promise<number> {
    return this.crossesRegions(move)
      ? this.copier.copy(
          RelocateTenantFilesUseCase.prefix(move.tenantId),
          move.targetRegion,
        )
      : 0;
  }

  /**
   * Deletes the copy in the target region of a move that aborted.
   * @param move The move.
   * @returns How many objects were deleted.
   */
  async discardCopy(move: TenantMoveRef): Promise<number> {
    return this.crossesRegions(move)
      ? this.copier.remove(
          RelocateTenantFilesUseCase.prefix(move.tenantId),
          move.targetRegion,
        )
      : 0;
  }

  /**
   * Deletes the tenant's bytes in this region once the move cleans up its source.
   * @param move The move.
   * @returns How many objects were deleted.
   */
  async discardSource(move: TenantMoveRef): Promise<number> {
    const region = this.regions.current();
    return region !== null && this.crossesRegions(move)
      ? this.copier.remove(
          RelocateTenantFilesUseCase.prefix(move.tenantId),
          region,
        )
      : 0;
  }

  /**
   * Deletes the tenant's bytes in this region when the tenant is erased.
   * @param tenantId The erased tenant.
   * @returns How many objects were deleted.
   */
  async discardTenant(tenantId: string): Promise<number> {
    const region = this.regions.current();
    return region !== null
      ? this.copier.remove(RelocateTenantFilesUseCase.prefix(tenantId), region)
      : 0;
  }

  private crossesRegions(move: TenantMoveRef): boolean {
    const region = this.regions.current();
    return region !== null && region !== move.targetRegion;
  }

  private static prefix(tenantId: string): string {
    return `${tenantId}/`;
  }
}
