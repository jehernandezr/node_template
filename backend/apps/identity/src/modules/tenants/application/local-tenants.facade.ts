import { Injectable } from '@nestjs/common';
import { IdentityErrorCode, TenantLifecycle } from '@contracts/identity';
import { IdentityError } from '../../../shared/errors/identity.error.js';
import type { TenantSnapshot } from '../domain/tenant-snapshot.js';
import { RelocateTenantUseCase } from './use-cases/relocate-tenant.use-case.js';
import { TenantReader } from './tenant-reader.js';
import { TenantsFacade } from './tenants.facade.js';

/** Lets sessions, sign-in and tenant moves read a tenant, check that it is active and relocate it to another region. */
@Injectable()
export class LocalTenantsFacade extends TenantsFacade {
  constructor(
    private readonly reader: TenantReader,
    private readonly relocation: RelocateTenantUseCase,
  ) {
    super();
  }

  override relocate(tenantId: string, region: string): Promise<void> {
    return this.relocation.execute(tenantId, region);
  }

  override get(tenantId: string): Promise<TenantSnapshot> {
    return this.reader.get(tenantId);
  }

  override async assertActive(tenantId: string): Promise<void> {
    const tenant = await this.reader.get(tenantId);
    if (tenant.status !== TenantLifecycle.Active) {
      throw new IdentityError(IdentityErrorCode.TenantSuspended);
    }
  }
}
