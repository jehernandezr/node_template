import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { CallOutcome } from '@platform/primitives';
import {
  CreateTenantCall,
  DiscardTenantCall,
  SuspendTenantCall,
  ReactivateTenantCall,
  ActivateTenantCall,
  type CreateTenantInput,
  type SuspendTenantInput,
  type TenantCallResult,
  type TenantRefInput,
  type TenantSummary,
} from '@contracts/identity';
import { ChangeTenantStatusUseCase } from '../application/use-cases/change-tenant-status.use-case.js';
import { ProvisionTenantUseCase } from '../application/use-cases/provision-tenant.use-case.js';

/** Internal calls the tenant sagas call to create, discard, suspend, reactivate and activate tenants. */
@Injectable()
export class TenantsInternalHandler {
  constructor(
    private readonly provision: ProvisionTenantUseCase,
    private readonly status: ChangeTenantStatusUseCase,
  ) {}

  /**
   * Internal call that provisions a tenant.
   * @param input Tenant data and owner.
   * @returns The new tenant.
   */
  @InternalHandler(CreateTenantCall)
  async createTenant(
    input: CreateTenantInput,
  ): Promise<HandlerResult<TenantSummary>> {
    return {
      outcome: CallOutcome.success(await this.provision.execute(input)),
    };
  }

  /**
   * Internal call that discards a tenant still provisioning, the compensation of creating it.
   * @param input Tenant to discard.
   * @returns The outcome.
   */
  @InternalHandler(DiscardTenantCall)
  async discardTenant(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantCallResult>> {
    return {
      outcome: CallOutcome.success(await this.status.discard(input.tenantId)),
    };
  }

  /**
   * Blocks a tenant on behalf of another service: announces it and raises the tenant epoch, so the access tokens
   * issued before stop working.
   * @param input Tenant and reason.
   * @returns The outcome.
   */
  @InternalHandler(SuspendTenantCall)
  async suspendTenant(
    input: SuspendTenantInput,
  ): Promise<HandlerResult<TenantCallResult>> {
    return {
      outcome: CallOutcome.success(await this.status.suspend(input.tenantId)),
    };
  }

  /**
   * Internal call that reactivates a suspended tenant.
   * @param input Tenant to reactivate.
   * @returns The outcome.
   */
  @InternalHandler(ReactivateTenantCall)
  async reactivateTenant(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantCallResult>> {
    return {
      outcome: CallOutcome.success(
        await this.status.reactivate(input.tenantId),
      ),
    };
  }

  /**
   * Internal call that activates a provisioned tenant.
   * @param input Tenant to activate.
   * @returns The outcome.
   */
  @InternalHandler(ActivateTenantCall)
  async activateTenant(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantCallResult>> {
    return {
      outcome: CallOutcome.success(await this.status.activate(input.tenantId)),
    };
  }
}
