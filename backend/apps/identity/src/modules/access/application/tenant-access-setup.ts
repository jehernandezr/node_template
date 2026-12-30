import { Injectable } from '@nestjs/common';
import { UsageMetric } from '@contracts/billing';
import {
  IdentityErrorCode,
  MembershipChangeKind,
  MembershipChangedEvent,
  TenantRole,
} from '@contracts/identity';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { QuotaExceededError } from '@platform/quotas';
import { SystemRolePermissions } from '../../../shared/constants/system-roles.constants.ts';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import { TenantAccessRepository } from '../ports/tenant-access.repository.ts';
import { UserAccessRepository } from '../ports/user-access.repository.ts';
import type { Membership } from '../domain/membership.ts';
import { TenantOwnership } from '../domain/tenant-ownership.ts';
import { AccessVersionPublisher } from './access-version-publisher.ts';

/**
 * Prepares the access of a new tenant, adds members and discards the access of a tenant that never
 * activated. The membership lives in the tenant shard; the `user_tenants` projection of the user shard is
 * written afterwards, in another transaction, and `MembershipChanged` leaves through the outbox for whoever
 * rebuilds it. A user who returns after a removal starts above the permission version the removal published.
 */
@Injectable()
export class TenantAccessSetup {
  /** Visible name of each system group and role. */
  static readonly SYSTEM_NAMES: Readonly<Record<TenantRole, string>> = {
    [TenantRole.Owner]: 'Owners',
    [TenantRole.Admin]: 'Admins',
    [TenantRole.Member]: 'Members',
    [TenantRole.Billing]: 'Billing',
  };

  constructor(
    private readonly tenantAccess: TenantAccessRepository,
    private readonly userAccess: UserAccessRepository,
    private readonly versions: AccessVersionPublisher,
    private readonly transactions: TransactionManager,
    private readonly bus: MessageBus,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Creates the system roles and groups and, if there is an owner, its membership. It runs in the caller's
   * transaction.
   * @param tenantId New tenant.
   * @param owner Owner of the tenant, if any.
   */
  async setup(tenantId: string, owner: UserRef | null): Promise<void> {
    if ((await this.tenantAccess.forTenant(tenantId).listGroups()).length > 0) {
      return;
    }
    for (const role of Object.values(TenantRole)) {
      const roleId = this.ids.next().toString();
      await this.tenantAccess.forTenant(tenantId).insertRole({
        id: roleId,
        tenantId,
        name: TenantAccessSetup.SYSTEM_NAMES[role],
        systemRole: role,
        permissions: SystemRolePermissions[role],
      });
      await this.tenantAccess.forTenant(tenantId).insertGroup({
        id: this.ids.next().toString(),
        tenantId,
        name: TenantAccessSetup.SYSTEM_NAMES[role],
        systemRole: role,
        roleIds: [roleId],
      });
    }
    await this.tenantAccess.forTenant(tenantId).bumpTenantVersion();
    if (owner !== null) {
      await this.insertMember(tenantId, owner, [TenantRole.Owner]);
    }
  }

  /**
   * Adds a member with those groups, or with the members group if none is given. If the user is already a
   * member nothing changes. While every owner of the tenant is leaving, only a new owner can join.
   * @param tenantId Tenant that gains the member.
   * @param ref New member.
   * @param groupIds Groups of the member.
   * @param seatLimit Members the plan admits; they are counted under the tenant lock, so concurrent
   *   additions never go past it. No limit if absent.
   * @throws IdentityError `IDENTITY.INVITATION.INVALID` if a group does not exist in the tenant, or if every
   *   owner is leaving and the new member is not an owner.
   * @throws QuotaExceededError `BILLING.QUOTA.EXCEEDED` if the tenant already holds `seatLimit` members.
   */
  async addMember(
    tenantId: string,
    ref: UserRef,
    groupIds: readonly string[],
    seatLimit: number | null = null,
  ): Promise<void> {
    await this.transactions.runInTransaction(async () => {
      await this.tenantAccess.forTenant(tenantId).lockForChanges();
      if (
        (await this.tenantAccess
          .forTenant(tenantId)
          .findMembership(ref.userId)) !== null
      ) {
        return;
      }
      const memberships = await this.tenantAccess
        .forTenant(tenantId)
        .listMemberships();
      if (seatLimit !== null && memberships.length >= seatLimit) {
        throw new QuotaExceededError(
          UsageMetric.Users,
          seatLimit,
          memberships.length,
        );
      }
      const groups = await this.tenantAccess.forTenant(tenantId).listGroups();
      const chosen =
        groupIds.length > 0
          ? groupIds
          : groups
              .filter((group) => group.systemRole === TenantRole.Member)
              .map((group) => group.id);
      if (chosen.some((id) => !groups.some((group) => group.id === id))) {
        throw new IdentityError(IdentityErrorCode.InvitationInvalid);
      }
      new TenantOwnership(groups).assertCanJoin(chosen, memberships);
      await this.saveMembership(tenantId, ref, chosen);
    });
    await this.project(tenantId, ref);
  }

  /**
   * Copies the membership to the user shard, or removes the copy if the user is no longer a member. It is
   * idempotent.
   * @param tenantId Tenant of the membership.
   * @param ref Member.
   */
  async project(tenantId: string, ref: UserRef): Promise<void> {
    const membership = await this.tenantAccess
      .forTenant(tenantId)
      .findMembership(ref.userId);
    const userAccess = this.userAccess.forUser(ref);
    if (membership === null) {
      await userAccess.removeTenant(ref.userId, tenantId);
      return;
    }
    await userAccess.projectTenant({
      userId: ref.userId,
      tenantId,
      joinedAt: membership.joinedAt,
    });
  }

  /**
   * How many members whose home is the tenant also belong to another tenant: their account outlives the tenant, so it
   * cannot close while they do.
   * @param tenantId Closing tenant.
   * @returns How many members are shared.
   */
  async sharedMembers(tenantId: string): Promise<number> {
    const memberships = await this.tenantAccess
      .forTenant(tenantId)
      .listMemberships();
    let shared = 0;
    for (const membership of memberships) {
      if (membership.homeTenantId !== tenantId) {
        continue;
      }
      const tenants = await this.userAccess
        .forUser({ userId: membership.userId, homeTenantId: tenantId })
        .listTenants(membership.userId);
      if (tenants.some((tenant) => tenant.tenantId !== tenantId)) {
        shared += 1;
      }
    }
    return shared;
  }

  /**
   * Deletes the whole access of a tenant that is being discarded: first the projections of its members,
   * then its memberships, groups, roles and versions. Repeating it after a partial run finishes the job.
   * @param tenantId Discarded tenant.
   */
  async discard(tenantId: string): Promise<void> {
    const memberships = await this.tenantAccess
      .forTenant(tenantId)
      .listMemberships();
    for (const membership of memberships) {
      await this.userAccess
        .forUser({
          userId: membership.userId,
          homeTenantId: membership.homeTenantId,
        })
        .removeTenant(membership.userId, tenantId);
    }
    await this.transactions.runInTransaction(() =>
      this.tenantAccess.forTenant(tenantId).purgeTenant(),
    );
  }

  private async insertMember(
    tenantId: string,
    ref: UserRef,
    roles: readonly TenantRole[],
  ): Promise<void> {
    const groups = await this.tenantAccess.forTenant(tenantId).listGroups();
    await this.saveMembership(
      tenantId,
      ref,
      groups
        .filter(
          (group) =>
            group.systemRole !== null && roles.includes(group.systemRole),
        )
        .map((group) => group.id),
    );
  }

  private async saveMembership(
    tenantId: string,
    ref: UserRef,
    groupIds: readonly string[],
  ): Promise<Membership> {
    const removedVersion = await this.tenantAccess
      .forTenant(tenantId)
      .removedVersion(ref.userId);
    const membership: Membership = {
      id: this.ids.next().toString(),
      tenantId,
      userId: ref.userId,
      homeTenantId: ref.homeTenantId,
      groupIds,
      permissionVersion: (removedVersion ?? 0) + 1,
      joinedAt: this.clock.now(),
      leavingSince: null,
    };
    await this.tenantAccess.forTenant(tenantId).insertMembership(membership);
    await this.bus.publish(
      MembershipChangedEvent,
      {
        tenantId,
        userId: ref.userId,
        kind: MembershipChangeKind.Added,
        groupIds: [...groupIds],
        changedAt: membership.joinedAt.toISOString(),
      },
      { tenantId },
    );
    if (removedVersion !== null) {
      await this.versions.memberChanged(
        tenantId,
        ref.userId,
        await this.tenantAccess.forTenant(tenantId).tenantVersion(),
        membership.permissionVersion,
      );
    }
    return membership;
  }
}
