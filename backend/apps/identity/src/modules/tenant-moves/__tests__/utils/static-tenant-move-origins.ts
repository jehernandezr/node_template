import {
  TenantMoveOrigins,
  type TenantMoveOrigin,
} from '../../ports/tenant-move-origins.ts';

/** Origins set by the test, by tenant. */
export class StaticTenantMoveOrigins extends TenantMoveOrigins {
  private readonly byTenant = new Map<string, TenantMoveOrigin>();

  /**
   * Places a tenant in a group and region.
   * @param tenantId Tenant.
   * @param origin Where it lives.
   * @returns This double.
   */
  place(tenantId: string, origin: TenantMoveOrigin): this {
    this.byTenant.set(tenantId, origin);
    return this;
  }

  override async originOf(
    tenantId: string,
  ): Promise<TenantMoveOrigin | undefined> {
    return this.byTenant.get(tenantId);
  }
}
