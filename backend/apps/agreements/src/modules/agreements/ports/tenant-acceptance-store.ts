import { AcceptanceStore } from './acceptance-store.ts';

/** The acceptances of a tenant, in its shard. */
export abstract class TenantAcceptanceStore extends AcceptanceStore {
  /**
   * The store routed to the tenant.
   * @param tenantId Tenant.
   * @returns The store.
   */
  abstract forTenant(tenantId: string): this;
}
