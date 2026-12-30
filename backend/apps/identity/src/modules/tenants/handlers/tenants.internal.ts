import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import {
  CreateTenantRpc,
  DiscardTenantRpc,
  SuspendTenantRpc,
  DeleteTenantRpc,
  BeginTenantDeletionRpc,
  CancelTenantDeletionRpc,
  DetachTenantRpc,
  type DeleteTenantInput,
  type TenantDeletionLaunch,
  ReactivateTenantRpc,
  ActivateTenantRpc,
  DeactivateTenantRpc,
  ListTenantsRpc,
  CountTenantsRpc,
  type TenantCount,
  GetTenantRpc,
  type CreateTenantInput,
  type ListTenantsInput,
  type ReactivateTenantInput,
  type SuspendTenantInput,
  type TenantRpcResult,
  type TenantListPage,
  type TenantRefInput,
  type TenantSummary,
} from '@contracts/identity';
import { ListTenantsUseCase } from '../application/list-tenants.use-case.ts';
import { TenantReader } from '../application/tenant-reader.ts';
import { TenantSummaryView } from '../application/tenant-summary-view.ts';
import { ChangeTenantStatusUseCase } from '../application/change-tenant-status.use-case.ts';
import { ProvisionTenantUseCase } from '../application/provision-tenant.use-case.ts';
import { StartTenantDeletionUseCase } from '../application/start-tenant-deletion.use-case.ts';

/**
 * Internal RPCs the tenant sagas call to create, discard, suspend, reactivate, activate, deactivate and delete tenants,
 * and the ones the backoffice calls to page the tenants of the region and to close one for good.
 */
@Injectable()
export class TenantsInternalHandler {
  constructor(
    private readonly provision: ProvisionTenantUseCase,
    private readonly status: ChangeTenantStatusUseCase,
    private readonly listing: ListTenantsUseCase,
    private readonly reader: TenantReader,
    private readonly deletion: StartTenantDeletionUseCase,
  ) {}

  /**
   * Internal RPC that provisions a tenant.
   * @param input Tenant data and owner.
   * @returns The new tenant.
   */
  @InternalHandler(CreateTenantRpc)
  async createTenant(
    input: CreateTenantInput,
  ): Promise<HandlerResult<TenantSummary>> {
    return {
      outcome: RpcOutcome.success(await this.provision.execute(input)),
    };
  }

  /**
   * Internal RPC that discards a tenant still provisioning, the compensation of creating it.
   * @param input Tenant to discard.
   * @returns The outcome.
   */
  @InternalHandler(DiscardTenantRpc)
  async discardTenant(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantRpcResult>> {
    return {
      outcome: RpcOutcome.success(await this.status.discard(input.tenantId)),
    };
  }

  /**
   * Blocks a tenant on behalf of another service: announces it and raises the tenant epoch, so the access tokens
   * issued before stop working.
   * @param input Tenant and reason.
   * @returns The outcome.
   */
  @InternalHandler(SuspendTenantRpc)
  async suspendTenant(
    input: SuspendTenantInput,
  ): Promise<HandlerResult<TenantRpcResult>> {
    return {
      outcome: RpcOutcome.success(
        await this.status.suspend(input.tenantId, input.reason ?? null),
      ),
    };
  }

  /**
   * Internal RPC that reactivates a suspended tenant.
   * @param input Tenant to reactivate and why.
   * @returns The outcome.
   */
  @InternalHandler(ReactivateTenantRpc)
  async reactivateTenant(
    input: ReactivateTenantInput,
  ): Promise<HandlerResult<TenantRpcResult>> {
    return {
      outcome: RpcOutcome.success(
        await this.status.reactivate(input.tenantId, input.reason ?? null),
      ),
    };
  }

  /**
   * Internal RPC that activates a provisioned tenant.
   * @param input Tenant to activate.
   * @returns The outcome.
   */
  @InternalHandler(ActivateTenantRpc)
  async activateTenant(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantRpcResult>> {
    return {
      outcome: RpcOutcome.success(await this.status.activate(input.tenantId)),
    };
  }

  /**
   * Internal RPC that returns an active tenant to provisioning, the compensation of activating it.
   * @param input Tenant to deactivate.
   * @returns The outcome.
   */
  @InternalHandler(DeactivateTenantRpc)
  async deactivateTenant(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantRpcResult>> {
    return {
      outcome: RpcOutcome.success(await this.status.deactivate(input.tenantId)),
    };
  }

  /**
   * Internal RPC that pages the tenants of the region for the backoffice.
   * @param input Filters, cursor and page size.
   * @returns The page, partial when a shard did not answer.
   */
  @InternalHandler(ListTenantsRpc)
  async listTenants(
    input: ListTenantsInput,
  ): Promise<HandlerResult<TenantListPage>> {
    return { outcome: RpcOutcome.success(await this.listing.execute(input)) };
  }

  /**
   * Internal RPC that counts the tenants of the region for the backoffice overview.
   * @returns The count, partial when a shard did not answer.
   */
  @InternalHandler(CountTenantsRpc)
  async countTenants(): Promise<HandlerResult<TenantCount>> {
    return { outcome: RpcOutcome.success(await this.listing.count()) };
  }

  /**
   * Internal RPC that reads one tenant for the backoffice.
   * @param input Tenant to read.
   * @returns The tenant.
   */
  @InternalHandler(GetTenantRpc)
  async getTenant(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantSummary>> {
    const tenant = await this.reader.get(input.tenantId);
    return {
      outcome: RpcOutcome.success(TenantSummaryView.summary(tenant)),
    };
  }

  /**
   * Internal RPC that starts closing a suspended company for good.
   * @param input Tenant and why it closes.
   * @returns The erasure and its saga.
   */
  @InternalHandler(DeleteTenantRpc)
  async deleteTenant(
    input: DeleteTenantInput,
  ): Promise<HandlerResult<TenantDeletionLaunch>> {
    return {
      outcome: RpcOutcome.success(await this.deletion.execute(input)),
    };
  }

  /**
   * Internal RPC that marks a suspended company as being deleted, the first step of `DeleteTenant`.
   * @param input Tenant and why it closes.
   * @returns Its resulting status.
   */
  @InternalHandler(BeginTenantDeletionRpc)
  async beginTenantDeletion(
    input: SuspendTenantInput,
  ): Promise<HandlerResult<TenantRpcResult>> {
    return {
      outcome: RpcOutcome.success(
        await this.status.beginDeletion(input.tenantId, input.reason ?? null),
      ),
    };
  }

  /**
   * Internal RPC that suspends a company being deleted again, the compensation of beginning its deletion.
   * @param input Tenant.
   * @returns Its resulting status.
   */
  @InternalHandler(CancelTenantDeletionRpc)
  async cancelTenantDeletion(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantRpcResult>> {
    return {
      outcome: RpcOutcome.success(
        await this.status.cancelDeletion(input.tenantId),
      ),
    };
  }

  /**
   * Internal RPC that removes a company being deleted from its members and frees its slug.
   * @param input Tenant.
   * @returns Its status.
   */
  @InternalHandler(DetachTenantRpc)
  async detachTenant(
    input: TenantRefInput,
  ): Promise<HandlerResult<TenantRpcResult>> {
    return {
      outcome: RpcOutcome.success(await this.status.detach(input.tenantId)),
    };
  }
}
