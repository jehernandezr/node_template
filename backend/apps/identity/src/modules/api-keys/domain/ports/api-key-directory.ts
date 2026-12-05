/** Global prefix index (`api_key_lookup`): with it a key reaches its tenant's shard. */
export abstract class ApiKeyDirectory {
  /**
   * Records in the catalog which tenant and region a prefix belongs to.
   * @param prefix Public prefix.
   * @param tenantId Owner tenant.
   * @param region Region of the tenant.
   */
  abstract register(
    prefix: string,
    tenantId: string,
    region: string,
  ): Promise<void>;
  /**
   * Finds the tenant of a prefix.
   * @param prefix Public prefix.
   * @returns The tenant, or `undefined`.
   */
  abstract tenantOf(prefix: string): Promise<string | undefined>;
  /**
   * Points the tenant's prefixes to `region` after moving it.
   * @param tenantId Moved tenant.
   * @param region New region.
   */
  abstract relocateTenant(tenantId: string, region: string): Promise<void>;
}
