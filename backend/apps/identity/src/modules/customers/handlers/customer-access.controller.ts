import { ActingCustomer, ActingMember, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import {
  AddCustomerGroupMemberRoute,
  CreateCustomerGrantRoute,
  CreateCustomerGroupRoute,
  CreateCustomerRuleSetRoute,
  DefineCustomerPermissionRoute,
  DeleteCustomerGroupRoute,
  DeleteCustomerPermissionRoute,
  DeleteCustomerRuleSetRoute,
  GetCustomerAccessRoute,
  GetCustomerOwnAccessRoute,
  ListCustomerGrantsRoute,
  ListCustomerGroupMembersRoute,
  ListCustomerGroupsRoute,
  ListCustomerPermissionsRoute,
  ListCustomerRuleSetsRoute,
  RemoveCustomerGroupMemberRoute,
  RevokeCustomerGrantRoute,
  UpdateCustomerGroupRoute,
  UpdateCustomerRuleSetRoute,
  type AddCustomerGroupMemberRequest,
  type CreateCustomerGrantRequest,
  type CreateCustomerGroupRequest,
  type CreateCustomerRuleSetRequest,
  type CustomerAccess,
  type CustomerGrant,
  type CustomerGrantList,
  type CustomerGroup,
  type CustomerGroupList,
  type CustomerGroupMemberPage,
  type CustomerPermissionDefinition,
  type CustomerPermissionList,
  type CustomerPermissionSet,
  type CustomerRuleSet,
  type CustomerRuleSetList,
  type DefineCustomerPermissionRequest,
  type DeleteCustomerGroupRequest,
  type DeleteCustomerPermissionRequest,
  type DeleteCustomerRuleSetRequest,
  type GetCustomerAccessRequest,
  type ListCustomerGrantsRequest,
  type ListCustomerGroupMembersRequest,
  type RemoveCustomerGroupMemberRequest,
  type RevokeCustomerGrantRequest,
  type UpdateCustomerGroupRequest,
  type UpdateCustomerRuleSetRequest,
} from '@contracts/identity';
import { IdentityResource } from '../../../shared/enums/identity-resource.enum.ts';
import { CustomerPermissions } from '../application/customer-permissions.ts';
import { ManageCustomerCatalogUseCase } from '../application/manage-customer-catalog.use-case.ts';
import { ManageCustomerGrantsUseCase } from '../application/manage-customer-grants.use-case.ts';
import { ManageCustomerGroupsUseCase } from '../application/manage-customer-groups.use-case.ts';

/**
 * HTTP routes of the access rules a business keeps for its customers: the staff manage the catalog, rule sets,
 * groups and grants, and a customer reads its own permissions.
 */
@Resource(IdentityResource.CustomerAccess)
export class CustomerAccessController {
  constructor(
    private readonly catalog: ManageCustomerCatalogUseCase,
    private readonly groups: ManageCustomerGroupsUseCase,
    private readonly grants: ManageCustomerGrantsUseCase,
    private readonly permissions: CustomerPermissions,
  ) {}

  /**
   * Reads the permissions of the signed-in customer.
   * @param actor The customer.
   * @returns Its permissions at its business.
   */
  @Endpoint(GetCustomerOwnAccessRoute)
  async getOwnAccess(
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerPermissionSet> {
    const customer = ActingCustomer.of(actor);
    const permissions = await this.permissions.of({
      tenantId: customer.tenantId,
      customerId: customer.customerId,
    });
    return { permissions: [...permissions] };
  }

  /**
   * Reads a customer's permissions with the groups and grants behind them.
   * @param input Customer.
   * @param actor Staff member.
   * @returns The customer's access.
   */
  @Endpoint(GetCustomerAccessRoute)
  getCustomerAccess(
    @Input() input: GetCustomerAccessRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerAccess> {
    return this.permissions.explain(
      ActingMember.of(actor).tenantId,
      input.customerId,
    );
  }

  /**
   * Lists the business catalog of customer permissions.
   * @param actor Staff member.
   * @returns The catalog.
   */
  @Endpoint(ListCustomerPermissionsRoute)
  listPermissions(
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerPermissionList> {
    return this.catalog.listPermissions(ActingMember.of(actor).tenantId);
  }

  /**
   * Defines a customer permission or changes its description.
   * @param input Key and description.
   * @param actor Staff member.
   * @returns The permission.
   */
  @Endpoint(DefineCustomerPermissionRoute)
  definePermission(
    @Input() input: DefineCustomerPermissionRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerPermissionDefinition> {
    return this.catalog.definePermission(
      ActingMember.of(actor).tenantId,
      input,
    );
  }

  /**
   * Removes a customer permission no rule set or grant uses.
   * @param input Key.
   * @param actor Staff member.
   */
  @Endpoint(DeleteCustomerPermissionRoute)
  async deletePermission(
    @Input() input: DeleteCustomerPermissionRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<void> {
    await this.catalog.deletePermission(
      ActingMember.of(actor).tenantId,
      input.key,
    );
  }

  /**
   * Lists the rule sets of the business.
   * @param actor Staff member.
   * @returns The rule sets.
   */
  @Endpoint(ListCustomerRuleSetsRoute)
  listRuleSets(
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerRuleSetList> {
    return this.catalog.listRuleSets(ActingMember.of(actor).tenantId);
  }

  /**
   * Creates a rule set.
   * @param input Name and permissions.
   * @param actor Staff member.
   * @returns The rule set.
   */
  @Endpoint(CreateCustomerRuleSetRoute)
  createRuleSet(
    @Input() input: CreateCustomerRuleSetRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerRuleSet> {
    return this.catalog.createRuleSet(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Replaces the name and permissions of a rule set.
   * @param input Rule set, name and permissions.
   * @param actor Staff member.
   * @returns The rule set.
   */
  @Endpoint(UpdateCustomerRuleSetRoute)
  updateRuleSet(
    @Input() input: UpdateCustomerRuleSetRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerRuleSet> {
    return this.catalog.updateRuleSet(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Deletes a rule set and its grants.
   * @param input Rule set.
   * @param actor Staff member.
   */
  @Endpoint(DeleteCustomerRuleSetRoute)
  async deleteRuleSet(
    @Input() input: DeleteCustomerRuleSetRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<void> {
    await this.catalog.deleteRuleSet(
      ActingMember.of(actor).tenantId,
      input.ruleSetId,
    );
  }

  /**
   * Lists the customer groups of the business.
   * @param actor Staff member.
   * @returns The groups.
   */
  @Endpoint(ListCustomerGroupsRoute)
  listGroups(@CurrentActor() actor: Actor | null): Promise<CustomerGroupList> {
    return this.groups.list(ActingMember.of(actor).tenantId);
  }

  /**
   * Creates a customer group.
   * @param input Name and whether it holds every customer.
   * @param actor Staff member.
   * @returns The group.
   */
  @Endpoint(CreateCustomerGroupRoute)
  createGroup(
    @Input() input: CreateCustomerGroupRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerGroup> {
    return this.groups.create(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Replaces the name of a customer group and whether it holds every customer.
   * @param input Group, name and whether it holds every customer.
   * @param actor Staff member.
   * @returns The group.
   */
  @Endpoint(UpdateCustomerGroupRoute)
  updateGroup(
    @Input() input: UpdateCustomerGroupRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerGroup> {
    return this.groups.update(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Deletes a customer group with its members and grants.
   * @param input Group.
   * @param actor Staff member.
   */
  @Endpoint(DeleteCustomerGroupRoute)
  async deleteGroup(
    @Input() input: DeleteCustomerGroupRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<void> {
    await this.groups.delete(ActingMember.of(actor).tenantId, input.groupId);
  }

  /**
   * Lists the customers added to a group, a page at a time.
   * @param input Group, page size and cursor.
   * @param actor Staff member.
   * @returns The page of members.
   */
  @Endpoint(ListCustomerGroupMembersRoute)
  listGroupMembers(
    @Input() input: ListCustomerGroupMembersRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerGroupMemberPage> {
    return this.groups.members(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Adds a customer to a group, or changes the expiry of a member.
   * @param input Group, customer and optional expiry.
   * @param actor Staff member.
   */
  @Endpoint(AddCustomerGroupMemberRoute)
  async addGroupMember(
    @Input() input: AddCustomerGroupMemberRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<void> {
    await this.groups.addMember(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Takes a customer out of a group.
   * @param input Group and customer.
   * @param actor Staff member.
   */
  @Endpoint(RemoveCustomerGroupMemberRoute)
  async removeGroupMember(
    @Input() input: RemoveCustomerGroupMemberRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<void> {
    await this.groups.removeMember(
      ActingMember.of(actor).tenantId,
      input.groupId,
      input.customerId,
    );
  }

  /**
   * Lists the grants given to one group or one customer.
   * @param input Group or customer.
   * @param actor Staff member.
   * @returns The grants.
   */
  @Endpoint(ListCustomerGrantsRoute)
  listGrants(
    @Input() input: ListCustomerGrantsRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerGrantList> {
    return this.grants.list(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Gives a rule set or one permission to a group or a customer.
   * @param input Subject, rule set or permission, and optional expiry.
   * @param actor Staff member.
   * @returns The grant.
   */
  @Endpoint(CreateCustomerGrantRoute)
  createGrant(
    @Input() input: CreateCustomerGrantRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<CustomerGrant> {
    return this.grants.create(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Takes back a grant.
   * @param input Grant.
   * @param actor Staff member.
   */
  @Endpoint(RevokeCustomerGrantRoute)
  async revokeGrant(
    @Input() input: RevokeCustomerGrantRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<void> {
    await this.grants.revoke(ActingMember.of(actor).tenantId, input.grantId);
  }
}
