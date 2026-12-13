/** The parent row a child row takes its tenant from, as a tenant-move manifest's `ViaParent` selector names it. */
export interface TenantParent {
  /** Parent table, for example `users`. */
  readonly table: string;
  /** Parent column the child column points at, for example `id`. */
  readonly key: string;
  /** Parent column with the tenant, for example `home_tenant_id`. */
  readonly tenant: string;
}
