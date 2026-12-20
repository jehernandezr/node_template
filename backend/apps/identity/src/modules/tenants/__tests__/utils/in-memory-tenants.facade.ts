import {
  CustomerGuestMode,
  CustomerSignUpMode,
  TenantLifecycle,
} from '@contracts/identity';
import { TenantsFacade } from '../../application/tenants.facade.ts';
import type { TenantSnapshot } from '../../domain/tenant-snapshot.ts';

/** In-memory tenants; one added without a customer sign-up or guest mode keeps it closed, like a new tenant. */
export class InMemoryTenantsFacade extends TenantsFacade {
  private readonly tenants = new Map<string, TenantSnapshot>();

  add(
    tenant: Omit<TenantSnapshot, 'customerSignUp' | 'customerGuests'> &
      Partial<Pick<TenantSnapshot, 'customerSignUp' | 'customerGuests'>>,
  ): this {
    this.tenants.set(tenant.id, {
      customerSignUp: CustomerSignUpMode.Closed,
      customerGuests: CustomerGuestMode.Closed,
      ...tenant,
    });
    return this;
  }

  override async get(tenantId: string): Promise<TenantSnapshot> {
    const tenant = this.tenants.get(tenantId);
    if (tenant === undefined) {
      throw new Error('Tenant not found');
    }
    return tenant;
  }

  override async find(tenantId: string): Promise<TenantSnapshot | null> {
    return this.tenants.get(tenantId) ?? null;
  }

  override async findBySlug(slug: string): Promise<TenantSnapshot | null> {
    return (
      [...this.tenants.values()].find((tenant) => tenant.slug === slug) ?? null
    );
  }

  override async assertActive(tenantId: string): Promise<void> {
    const tenant = await this.get(tenantId);
    if (tenant.status !== TenantLifecycle.Active) {
      throw new Error('Tenant not active');
    }
  }

  override async relocate(tenantId: string, region: string): Promise<void> {
    this.tenants.set(tenantId, { ...(await this.get(tenantId)), region });
  }
}
