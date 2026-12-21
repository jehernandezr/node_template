import { Injectable } from '@nestjs/common';
import { IdentityErrorCode, TenantLifecycle } from '@contracts/identity';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { TenantSnapshot } from '../domain/tenant-snapshot.ts';
import { TenantCatalog, type GuestRetention } from '../ports/tenant-catalog.ts';
import { TenantDirectory } from '../ports/tenant-directory.ts';
import { RelocateTenantUseCase } from './relocate-tenant.use-case.ts';
import { TenantReader } from './tenant-reader.ts';
import { TenantsFacade } from './tenants.facade.ts';

/**
 * Lets sessions, sign-in, customers and tenant moves read a tenant, check that it is active and relocate it to
 * another region.
 */
@Injectable()
export class LocalTenantsFacade extends TenantsFacade {
  constructor(
    private readonly reader: TenantReader,
    private readonly relocation: RelocateTenantUseCase,
    private readonly directory: TenantDirectory,
    private readonly catalog: TenantCatalog,
  ) {
    super();
  }

  override guestRetentions(): Promise<readonly GuestRetention[]> {
    return this.catalog.guestRetentions();
  }

  override relocate(tenantId: string, region: string): Promise<void> {
    return this.relocation.execute(tenantId, region);
  }

  override get(tenantId: string): Promise<TenantSnapshot> {
    return this.reader.get(tenantId);
  }

  override find(tenantId: string): Promise<TenantSnapshot | null> {
    return this.reader.find(tenantId);
  }

  override async findBySlug(slug: string): Promise<TenantSnapshot | null> {
    const tenantId = await this.directory.tenantOf(slug);
    return tenantId === null ? null : this.reader.find(tenantId);
  }

  override async assertActive(tenantId: string): Promise<void> {
    const tenant = await this.reader.get(tenantId);
    if (tenant.status !== TenantLifecycle.Active) {
      throw new IdentityError(IdentityErrorCode.TenantSuspended);
    }
  }
}
