import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  TenantReactivatedEvent,
  TenantLifecycle,
  TenantSuspendedEvent,
  type TenantRpcResult,
} from '@contracts/identity';
import { AuthStateWriter } from '@platform/auth';
import { Clock, TransactionManager, DurationMs } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import { AccessFacade } from '../../access/index.ts';
import { TenantDirectory } from '../ports/tenant-directory.ts';
import { TenantRepository } from '../ports/tenant.repository.ts';
import type { Tenant } from '../domain/tenant.ts';

/**
 * Activates, deactivates, suspends, reactivates and discards tenants, and walks a suspended one through its deletion.
 * Suspending writes `auth:epoch:tenant:{id}` with `suspended`, so every service rejects the tokens of the tenant without
 * asking identity; a tenant being deleted keeps that epoch.
 */
@Injectable()
export class ChangeTenantStatusUseCase {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly directory: TenantDirectory,
    private readonly access: AccessFacade,
    private readonly state: AuthStateWriter,
    private readonly transactions: TransactionManager,
    private readonly bus: MessageBus,
    private readonly clock: Clock,
  ) {}

  /**
   * Activates a provisioned tenant.
   * @param tenantId Tenant.
   * @returns Its resulting status.
   * @throws IdentityError `IDENTITY.TENANT.NOT_FOUND` if it does not exist.
   */
  activate(tenantId: string): Promise<TenantRpcResult> {
    return this.change(tenantId, async (tenant) => {
      if (tenant.activate()) {
        await this.tenants.forTenant(tenantId).update(tenant);
      }
    });
  }

  /**
   * Returns an active tenant to provisioning, the reversal of `activate`.
   * @param tenantId Tenant.
   * @returns Its resulting status.
   * @throws IdentityError `IDENTITY.TENANT.NOT_FOUND` if it does not exist.
   */
  deactivate(tenantId: string): Promise<TenantRpcResult> {
    return this.change(tenantId, async (tenant) => {
      if (tenant.deactivate()) {
        await this.tenants.forTenant(tenantId).update(tenant);
      }
    });
  }

  /**
   * Suspends a tenant and rejects its tokens everywhere.
   * @param tenantId Tenant.
   * @param reason Why, kept on the tenant and in its audit log, or `null`.
   * @returns Its resulting status.
   * @throws IdentityError `IDENTITY.TENANT.NOT_FOUND` if it does not exist.
   */
  async suspend(
    tenantId: string,
    reason: string | null = null,
  ): Promise<TenantRpcResult> {
    const now = this.clock.now();
    const result = await this.change(tenantId, async (tenant) => {
      if (tenant.suspend(reason)) {
        await this.tenants.forTenant(tenantId).update(tenant);
        await this.bus.publish(
          TenantSuspendedEvent,
          { tenantId, suspendedAt: now.toISOString() },
          { tenantId },
        );
      }
    });
    await this.state.setTenantEpoch(tenantId, {
      revokedBefore: this.seconds(now),
      suspended: true,
    });
    return result;
  }

  /**
   * Reactivates a suspended tenant.
   * @param tenantId Tenant.
   * @param reason Why, kept on the tenant and in its audit log, or `null`.
   * @returns Its resulting status.
   * @throws IdentityError `IDENTITY.TENANT.NOT_FOUND` if it does not exist.
   */
  async reactivate(
    tenantId: string,
    reason: string | null = null,
  ): Promise<TenantRpcResult> {
    const now = this.clock.now();
    const result = await this.change(tenantId, async (tenant) => {
      if (tenant.reactivate(reason)) {
        await this.tenants.forTenant(tenantId).update(tenant);
        await this.bus.publish(
          TenantReactivatedEvent,
          { tenantId, reactivatedAt: now.toISOString() },
          { tenantId },
        );
      }
    });
    await this.state.setTenantEpoch(tenantId, {
      revokedBefore: this.seconds(now),
      suspended: false,
    });
    return result;
  }

  /**
   * Checks that a tenant can close for good: a suspended organization whose members homed in it belong to no other
   * tenant, since identity erases them with it.
   * @param tenantId Tenant.
   * @throws IdentityError `IDENTITY.TENANT.NOT_FOUND` if it does not exist.
   * @throws IdentityError `IDENTITY.TENANT.NOT_CLOSABLE` if it is not a suspended organization.
   * @throws IdentityError `IDENTITY.TENANT.MEMBERS_SHARED` if some of its members belong to other tenants too.
   */
  async assertClosable(tenantId: string): Promise<void> {
    const tenant = await this.tenants.forTenant(tenantId).find(tenantId);
    if (tenant === null) {
      throw new IdentityError(IdentityErrorCode.TenantNotFound);
    }
    if (!tenant.isClosable()) {
      throw new IdentityError(IdentityErrorCode.TenantNotClosable);
    }
    const shared = await this.access.sharedMembers(tenantId);
    if (shared > 0) {
      throw new IdentityError(
        IdentityErrorCode.TenantMembersShared,
        'Members of the tenant belong to other tenants',
        { shared },
      );
    }
  }

  /**
   * Marks a suspended tenant as being deleted, after checking it can close.
   * @param tenantId Tenant.
   * @param reason Why it closes, kept on the tenant and in its audit log, or `null`.
   * @returns Its resulting status.
   * @throws IdentityError `IDENTITY.TENANT.NOT_FOUND`, `IDENTITY.TENANT.NOT_CLOSABLE` or
   *   `IDENTITY.TENANT.MEMBERS_SHARED`, as `assertClosable`.
   */
  async beginDeletion(
    tenantId: string,
    reason: string | null = null,
  ): Promise<TenantRpcResult> {
    await this.assertClosable(tenantId);
    return this.change(tenantId, async (tenant) => {
      if (tenant.beginDeletion(reason)) {
        await this.tenants.forTenant(tenantId).update(tenant);
      }
    });
  }

  /**
   * Returns a tenant being deleted to suspended, the reversal of `beginDeletion`.
   * @param tenantId Tenant.
   * @returns Its resulting status.
   * @throws IdentityError `IDENTITY.TENANT.NOT_FOUND` if it does not exist.
   */
  cancelDeletion(tenantId: string): Promise<TenantRpcResult> {
    return this.change(tenantId, async (tenant) => {
      if (tenant.cancelDeletion()) {
        await this.tenants.forTenant(tenantId).update(tenant);
      }
    });
  }

  /**
   * Removes a tenant being deleted from the tenant lists of its members and frees its slug, right before every service
   * erases it. Repeating it changes nothing; once the tenant is gone it answers `Deleting`.
   * @param tenantId Tenant being deleted.
   * @returns Its status.
   * @throws IdentityError `IDENTITY.TENANT.NOT_CLOSABLE` if it is not being deleted.
   */
  async detach(tenantId: string): Promise<TenantRpcResult> {
    const tenant = await this.tenants.forTenant(tenantId).find(tenantId);
    if (tenant === null) {
      return { tenantId, status: TenantLifecycle.Deleting };
    }
    const state = tenant.snapshot();
    if (state.status !== TenantLifecycle.Deleting) {
      throw new IdentityError(IdentityErrorCode.TenantNotClosable);
    }
    await this.access.discardTenant(tenantId);
    await this.directory.release(state.slug, tenantId);
    return { tenantId, status: state.status };
  }

  /**
   * Deletes a tenant that never became active, with all its access and the projections of its members.
   * An active or suspended tenant is not discarded: its status is answered. The access goes before the
   * tenant row, so a repetition after a partial run still finds the tenant and finishes; once the tenant is
   * gone it answers `Deleting`.
   * @param tenantId Tenant to discard.
   * @returns Its status before the discard, or `Deleting` if it no longer exists.
   */
  async discard(tenantId: string): Promise<TenantRpcResult> {
    const tenant = await this.tenants.forTenant(tenantId).find(tenantId);
    if (tenant === null) {
      return { tenantId, status: TenantLifecycle.Deleting };
    }
    const state = tenant.snapshot();
    if (!tenant.canBeDiscarded()) {
      return { tenantId, status: state.status };
    }
    await this.access.discardTenant(tenantId);
    await this.transactions.runInTransaction(() =>
      this.tenants.forTenant(tenantId).delete(tenantId),
    );
    await this.directory.release(state.slug, tenantId);
    return { tenantId, status: state.status };
  }

  private async change(
    tenantId: string,
    apply: (tenant: Tenant) => Promise<void>,
  ): Promise<TenantRpcResult> {
    return this.transactions.runInTransaction(async () => {
      const tenant = await this.tenants.forTenant(tenantId).find(tenantId);
      if (tenant === null) {
        throw new IdentityError(IdentityErrorCode.TenantNotFound);
      }
      await apply(tenant);
      return { tenantId, status: tenant.snapshot().status };
    });
  }

  private seconds(now: Date): number {
    return Math.floor(now.getTime() / DurationMs.Second);
  }
}
