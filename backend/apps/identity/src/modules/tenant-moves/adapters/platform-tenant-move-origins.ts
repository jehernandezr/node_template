import type { TenantMoves } from '@platform/tenant-move';
import {
  TenantMoveOrigins,
  type TenantMoveOrigin,
} from '../ports/tenant-move-origins.ts';

/** Reads the origin of a tenant from identity's own shard directory, through the platform move steps. */
export class PlatformTenantMoveOrigins extends TenantMoveOrigins {
  /**
   * @param moves Identity's move steps.
   */
  constructor(private readonly moves: TenantMoves) {
    super();
  }

  /**
   * The configured shard group and the region the tenant lives in now.
   * @param tenantId Tenant.
   * @returns The origin, or `null` if the tenant is not placed in one configured group.
   */
  override originOf(tenantId: string): Promise<TenantMoveOrigin | null> {
    return this.moves.originOf(tenantId);
  }
}
