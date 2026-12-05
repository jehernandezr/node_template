import type { PlatformRole } from '@contracts/identity';
import type { UserTenant } from '../user-tenant.js';

/** Access data that lives in the user shard. */
export abstract class UserAccessRepository {
  /**
   * Lists the tenants projected for a user.
   * @param userId User.
   * @returns The projected memberships.
   */
  abstract listTenants(userId: string): Promise<readonly UserTenant[]>;

  /**
   * Projects a membership into the user shard. It is idempotent.
   * @param tenant Projected membership.
   */
  abstract projectTenant(tenant: UserTenant): Promise<void>;

  /**
   * Removes the projection of a membership.
   * @param userId User.
   * @param tenantId Tenant the user no longer belongs to.
   */
  abstract removeTenant(userId: string, tenantId: string): Promise<void>;

  /**
   * Lists the platform roles of a user.
   * @param userId User.
   * @returns The platform roles.
   */
  abstract platformRoles(userId: string): Promise<readonly PlatformRole[]>;

  /**
   * Gives a user a platform role, which works across every tenant; granting it again changes nothing.
   * @param userId User.
   * @param role Granted role.
   */
  abstract grantPlatformRole(userId: string, role: PlatformRole): Promise<void>;
}
