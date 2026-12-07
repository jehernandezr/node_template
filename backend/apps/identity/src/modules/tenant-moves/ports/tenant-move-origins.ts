/** Where a tenant lives now: the shard group and region a move points it back to when it is undone. */
export interface TenantMoveOrigin {
  readonly group: string;
  readonly region: string;
}

/** Reads where a tenant lives before it moves. */
export abstract class TenantMoveOrigins {
  /**
   * The configured shard group and the region the tenant lives in now.
   * @param tenantId Tenant.
   * @returns The origin, or `undefined` if the tenant is not placed in one configured group.
   */
  abstract originOf(tenantId: string): Promise<TenantMoveOrigin | undefined>;
}
