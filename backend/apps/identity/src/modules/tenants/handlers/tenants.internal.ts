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
  DeactivateTenantCall,
  ListTenantsCall,
  type CreateTenantInput,
  type ListTenantsInput,
  type ReactivateTenantInput,
  type SuspendTenantInput,
  type TenantCallResult,
  type TenantListPage,
  type TenantRefInput,
  type TenantSummary,
} from '@contracts/identity';
import { ListTenantsUseCase } from '../application/list-tenants.use-case.ts';
import { ChangeTenantStatusUseCase } from '../application/change-tenant-status.use-case.ts';
import { ProvisionTenantUseCase } from '../application/provision-tenant.use-case.ts';

/**
 * Internal calls the tenant sagas call to create, discard, suspend, reactivate, activate and deactivate tenants, and
 * the one the backoffice calls to page the tenants of the region.
 */
@Injectable()
export class TenantsInternalHandler {
  constructor(
    private readonly provision: ProvisionTenantUseCase,
    private readonly status: ChangeTenantStatusUseCase,
    private readonly listing: ListTenantsUseCase,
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
      outcome: CallOutcome.success(
        await this.status.suspend(input.tenantId, input.reason ?? null),
      ),
    };
  }

  /**
   * Internal call that reactivates a suspended tenant.
   * @param input Tenant to reactivate and why.
   * @returns The outcome.
   */
  @InternalHandler(ReactivateTenantCall)
  async reactivateTenant(
    input: ReactivateTenantInput,
  ): Promise<HandlerResult<TenantCallResult>> {
    return {
      outcome: CallOutcome.success(
        await this.status.reactivate(input.tenantId, input.reason ?? null),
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

  /**
   * Internal call that returns an active tenant to provisioning, the compensation of activating it.
   * @param input Tenant to deactivate.
   * @returns The outcome.
   */
  @InternalHandler(DeactivateTenantCall)
  async deactivateTenant(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantCallResult>> {
    return {
      outcome: CallOutcome.success(
        await this.status.deactivate(input.tenantId),
      ),
    };
  }

  /**
   * Internal call that pages the tenants of the region for the backoffice.
   * @param input Filters, cursor and page size.
   * @returns The page, partial when a shard did not answer.
   */
  @InternalHandler(ListTenantsCall)
  async listTenants(
    input: ListTenantsInput,
  ): Promise<HandlerResult<TenantListPage>> {
    return { outcome: CallOutcome.success(await this.listing.execute(input)) };
  }
}
