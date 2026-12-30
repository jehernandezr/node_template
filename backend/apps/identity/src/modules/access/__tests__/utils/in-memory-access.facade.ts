import { FixedClock } from '@platform/kernel/test-utils';
import type {
  Permission,
  PermissionsChangedPayload,
  UserAccess,
} from '@contracts/identity';
import { ActorGuards, type Actor } from '@platform/auth';
import type { UserRef } from '../../../../shared/types/user-ref.type.ts';
import { AccessFacade } from '../../application/access.facade.ts';
import type { UserTenant } from '../../domain/user-tenant.ts';
import { IdentityError } from '../../../../shared/errors/identity.error.ts';

const keyOf = (userId: string, tenantId: string): string =>
  `${userId}@${tenantId}`;

/** Accesses, memberships and default tenants in memory. */
export class InMemoryAccessFacade extends AccessFacade {
  private readonly clock = new FixedClock();
  readonly added: Array<{
    tenantId: string;
    ref: UserRef;
    groupIds: readonly string[];
  }> = [];
  private readonly accesses = new Map<string, UserAccess>();
  private readonly memberships = new Set<string>();
  private readonly defaults = new Map<string, string>();
  private readonly shared = new Map<string, number>();
  private readonly mfaEveryLogin = new Set<string>();
  private readonly groupPermissions = new Map<string, readonly Permission[]>();

  setAccess(userId: string, tenantId: string, access: UserAccess): this {
    this.accesses.set(keyOf(userId, tenantId), access);
    return this;
  }

  /**
   * Sets how many members homed in a tenant also belong to another one.
   * @param tenantId Tenant.
   * @param count Shared members.
   * @returns The same facade.
   */
  setSharedMembers(tenantId: string, count: number): this {
    this.shared.set(tenantId, count);
    return this;
  }

  addMembership(userId: string, tenantId: string): this {
    this.memberships.add(keyOf(userId, tenantId));
    return this;
  }

  /** Permissions a group grants: `assertCanGrantGroups` uses them. */
  setGroupPermissions(
    groupId: string,
    permissions: readonly Permission[],
  ): this {
    this.groupPermissions.set(groupId, permissions);
    return this;
  }

  setDefaultTenant(userId: string, tenantId: string): this {
    this.defaults.set(userId, tenantId);
    return this;
  }

  requireMfaOnEveryLogin(userId: string, tenantId: string): this {
    this.mfaEveryLogin.add(keyOf(userId, tenantId));
    return this;
  }

  override async resolve(
    userId: string,
    tenantId: string,
  ): Promise<UserAccess> {
    const access = this.accesses.get(keyOf(userId, tenantId));
    if (access === undefined) {
      throw new Error('Access not found');
    }
    return access;
  }

  override async isMember(userId: string, tenantId: string): Promise<boolean> {
    return this.memberships.has(keyOf(userId, tenantId));
  }

  override async defaultTenant(ref: UserRef): Promise<string> {
    const tenantId = this.defaults.get(ref.userId);
    if (tenantId === undefined) {
      throw new Error('Default tenant not found');
    }
    return tenantId;
  }

  override async requiresMfaOnEveryLogin(
    ref: UserRef,
    tenantId: string,
  ): Promise<boolean> {
    return this.mfaEveryLogin.has(keyOf(ref.userId, tenantId));
  }

  override async addMember(
    tenantId: string,
    ref: UserRef,
    groupIds: readonly string[],
  ): Promise<void> {
    this.added.push({ tenantId, ref, groupIds });
    this.memberships.add(keyOf(ref.userId, tenantId));
  }

  override async assertCanGrantGroups(
    tenantId: string,
    actor: Actor | null,
    groupIds: readonly string[],
  ): Promise<void> {
    const granted =
      actor === null ||
      ActorGuards.isSystem(actor) ||
      ActorGuards.isCustomer(actor)
        ? []
        : ActorGuards.isServiceAccount(actor)
          ? actor.permissions
          : (this.accesses.get(keyOf(actor.userId, tenantId))?.permissions ??
            []);
    const missing = groupIds
      .flatMap((id) => this.groupPermissions.get(id) ?? [])
      .filter((permission) => !granted.includes(permission));
    if (missing.length > 0) {
      throw IdentityError.forbidden(missing);
    }
  }

  readonly setUp: Array<{ tenantId: string; owner?: UserRef }> = [];

  override async setupTenant(
    tenantId: string,
    owner: UserRef | null,
  ): Promise<void> {
    this.setUp.push(owner === null ? { tenantId } : { tenantId, owner });
    if (owner !== null) {
      this.memberships.add(keyOf(owner.userId, tenantId));
    }
  }

  readonly projected: Array<{ tenantId: string; ref: UserRef }> = [];

  override async projectMembership(
    tenantId: string,
    ref: UserRef,
  ): Promise<void> {
    this.projected.push({ tenantId, ref });
  }

  private readonly departures = new Set<string>();

  /**
   * Tells whether the user is leaving the tenant because a deletion of their account reserved it.
   * @param userId User.
   * @param tenantId Tenant.
   * @returns Whether the departure is reserved.
   */
  isLeaving(userId: string, tenantId: string): boolean {
    return this.departures.has(keyOf(userId, tenantId));
  }

  /** {@inheritDoc AccessFacade.reserveDepartures} */
  override async reserveDepartures(ref: UserRef): Promise<readonly string[]> {
    const reserved: string[] = [];
    for (const { tenantId } of await this.tenantsOf(ref)) {
      const key = keyOf(ref.userId, tenantId);
      if (!this.departures.has(key)) {
        this.departures.add(key);
        reserved.push(tenantId);
      }
    }
    return reserved;
  }

  /** {@inheritDoc AccessFacade.releaseDepartures} */
  override async releaseDepartures(
    ref: UserRef,
    tenantIds: readonly string[],
  ): Promise<void> {
    for (const tenantId of tenantIds) {
      this.departures.delete(keyOf(ref.userId, tenantId));
    }
  }

  /** {@inheritDoc AccessFacade.cancelDepartures} */
  override async cancelDepartures(ref: UserRef): Promise<void> {
    for (const { tenantId } of await this.tenantsOf(ref)) {
      this.departures.delete(keyOf(ref.userId, tenantId));
    }
  }

  override async removeFromAllTenants(ref: UserRef): Promise<void> {
    for (const key of [...this.memberships]) {
      if (key.startsWith(`${ref.userId}@`)) {
        this.memberships.delete(key);
      }
    }
  }

  override async discardTenant(tenantId: string): Promise<void> {
    for (const key of [...this.memberships]) {
      if (key.endsWith(`@${tenantId}`)) {
        this.memberships.delete(key);
      }
    }
  }

  override async sharedMembers(tenantId: string): Promise<number> {
    return this.shared.get(tenantId) ?? 0;
  }

  override async memberPermissions(
    tenantId: string,
    userId: string,
  ): Promise<readonly Permission[]> {
    return this.accesses.get(keyOf(userId, tenantId))?.permissions ?? [];
  }

  override async assertGroupsWithin(
    _tenantId: string,
    groupIds: readonly string[],
    granted: readonly Permission[],
  ): Promise<void> {
    const missing = groupIds
      .flatMap((id) => this.groupPermissions.get(id) ?? [])
      .filter((permission) => !granted.includes(permission));
    if (missing.length > 0) {
      throw IdentityError.forbidden(missing);
    }
  }

  readonly replayed: PermissionsChangedPayload[] = [];

  override async replayPermissionVersion(
    event: PermissionsChangedPayload,
  ): Promise<void> {
    this.replayed.push(event);
  }

  readonly refreshed: string[] = [];

  override async refreshTenant(tenantId: string): Promise<void> {
    this.refreshed.push(tenantId);
  }

  override async tenantsOf(ref: UserRef): Promise<readonly UserTenant[]> {
    return [...this.memberships]
      .filter((key) => key.startsWith(`${ref.userId}@`))
      .map((key) => ({
        userId: ref.userId,
        tenantId: key.slice(ref.userId.length + 1),
        joinedAt: this.clock.now(),
      }));
  }
}
