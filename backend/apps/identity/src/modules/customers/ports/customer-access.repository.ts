import type { CustomerGrantSubject } from '@contracts/identity';
import type { CustomerGrant } from '../domain/customer-grant.ts';
import type { CustomerGroup } from '../domain/customer-group.ts';
import type { CustomerGroupMember } from '../domain/customer-group-member.ts';
import type { CustomerPermission } from '../domain/customer-permission.ts';
import type { CustomerRuleSet } from '../domain/customer-rule-set.ts';

/** What reaches a customer: the groups it is in now and the grants given to it or to those groups. */
export interface CustomerReach {
  readonly groupIds: readonly string[];
  readonly grants: readonly CustomerGrant[];
}

/** The access rules a business keeps for its customers, in the tenant's shard. */
export abstract class CustomerAccessRepository {
  /**
   * A view of the repository on a business.
   * @param tenantId Business.
   * @returns The view.
   */
  abstract forTenant(tenantId: string): CustomerAccessRepository;

  /**
   * Reads the catalog of the business.
   * @returns The permissions, by key.
   */
  abstract listPermissions(): Promise<readonly CustomerPermission[]>;

  /**
   * Creates a permission or replaces the description of the one with its key.
   * @param permission The permission; its id is kept only when it is new.
   * @returns The stored permission.
   */
  abstract savePermission(
    permission: CustomerPermission,
  ): Promise<CustomerPermission>;

  /**
   * Removes a permission of the catalog.
   * @param key Key of the permission.
   * @returns `false` if the catalog did not have it.
   */
  abstract deletePermission(key: string): Promise<boolean>;

  /**
   * Whether a rule set or a grant still names a permission.
   * @param key Key of the permission.
   * @returns `true` if one does.
   */
  abstract isPermissionUsed(key: string): Promise<boolean>;

  /**
   * Reads the rule sets of the business.
   * @returns The rule sets, by name.
   */
  abstract listRuleSets(): Promise<readonly CustomerRuleSet[]>;

  /**
   * Stores a new rule set.
   * @param ruleSet The rule set.
   * @returns `false` if the name is taken.
   */
  abstract insertRuleSet(ruleSet: CustomerRuleSet): Promise<boolean>;

  /**
   * Replaces the name and permissions of a rule set.
   * @param ruleSet The rule set.
   * @returns `false` if the name is taken.
   */
  abstract updateRuleSet(ruleSet: CustomerRuleSet): Promise<boolean>;

  /**
   * Deletes a rule set and its grants.
   * @param ruleSetId Rule set.
   * @returns `false` if there was no such rule set.
   */
  abstract deleteRuleSet(ruleSetId: string): Promise<boolean>;

  /**
   * Reads the customer groups of the business.
   * @returns The groups, by name.
   */
  abstract listGroups(): Promise<readonly CustomerGroup[]>;

  /**
   * Stores a new group.
   * @param group The group.
   * @returns `false` if the name is taken.
   */
  abstract insertGroup(group: CustomerGroup): Promise<boolean>;

  /**
   * Replaces the name of a group and whether it holds every customer.
   * @param group The group.
   * @returns `false` if the name is taken.
   */
  abstract updateGroup(group: CustomerGroup): Promise<boolean>;

  /**
   * Deletes a group with its members and grants.
   * @param groupId Group.
   * @returns `false` if there was no such group.
   */
  abstract deleteGroup(groupId: string): Promise<boolean>;

  /**
   * A page of the members of a group, newest first.
   * @param groupId Group.
   * @param afterId Last member id of the previous page.
   * @param limit Size of the page.
   * @returns The members.
   */
  abstract pageMembers(
    groupId: string,
    afterId: string | null,
    limit: number,
  ): Promise<readonly CustomerGroupMember[]>;

  /**
   * Adds a customer to a group, or replaces the expiry of a member.
   * @param member The membership; its id is kept only when it is new.
   */
  abstract saveMember(member: CustomerGroupMember): Promise<void>;

  /**
   * Takes a customer out of a group.
   * @param groupId Group.
   * @param customerId Customer.
   * @returns `false` if the customer was not in the group.
   */
  abstract deleteMember(groupId: string, customerId: string): Promise<boolean>;

  /**
   * The grants given to one group or one customer, newest first.
   * @param subject Kind of subject.
   * @param subjectId Group or customer.
   * @returns The grants, expired ones included.
   */
  abstract listGrants(
    subject: CustomerGrantSubject,
    subjectId: string,
  ): Promise<readonly CustomerGrant[]>;

  /**
   * Stores a new grant.
   * @param grant The grant.
   */
  abstract insertGrant(grant: CustomerGrant): Promise<void>;

  /**
   * Takes a grant back.
   * @param grantId Grant.
   * @returns `false` if there was no such grant.
   */
  abstract deleteGrant(grantId: string): Promise<boolean>;

  /**
   * The groups a customer is in at an instant and the grants given to it or to them, expired grants included.
   * @param customerId Customer.
   * @param now Instant that decides which memberships still count.
   * @returns What reaches the customer.
   */
  abstract reachOf(customerId: string, now: Date): Promise<CustomerReach>;
}
