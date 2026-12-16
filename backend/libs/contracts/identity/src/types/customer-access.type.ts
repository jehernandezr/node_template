import type { Page } from '@contracts/platform';
import type { CustomerGrantSubject } from '../enums/customer.enum.ts';

/** A permission the business defines for its customers, such as `orders:place`. */
export interface CustomerPermissionDefinition {
  key: string;
  description: string;
}

/** The business's catalog of customer permissions. */
export interface CustomerPermissionList {
  items: CustomerPermissionDefinition[];
}

/** Defines a customer permission, or changes its description. */
export interface DefineCustomerPermissionRequest {
  key: string;
  description: string;
}

/** Customer permission to remove from the catalog. */
export interface DeleteCustomerPermissionRequest {
  key: string;
}

/** A named set of customer permissions, granted as a whole. */
export interface CustomerRuleSet {
  id: string;
  name: string;
  permissions: string[];
}

/** The rule sets of the business. */
export interface CustomerRuleSetList {
  items: CustomerRuleSet[];
}

/** Creation of a rule set. */
export interface CreateCustomerRuleSetRequest {
  name: string;
  permissions: string[];
}

/** Replaces the name and permissions of a rule set. */
export interface UpdateCustomerRuleSetRequest {
  ruleSetId: string;
  name: string;
  permissions: string[];
}

/** Rule set to delete, with its grants. */
export interface DeleteCustomerRuleSetRequest {
  ruleSetId: string;
}

/** A group of customers. A group for every customer holds all of them without adding anyone. */
export interface CustomerGroup {
  id: string;
  name: string;
  everyCustomer: boolean;
}

/** The customer groups of the business. */
export interface CustomerGroupList {
  items: CustomerGroup[];
}

/** Creation of a customer group. */
export interface CreateCustomerGroupRequest {
  name: string;
  everyCustomer: boolean;
}

/** Replaces the name of a customer group and whether it holds every customer. */
export interface UpdateCustomerGroupRequest {
  groupId: string;
  name: string;
  everyCustomer: boolean;
}

/** Customer group to delete, with its members and grants. */
export interface DeleteCustomerGroupRequest {
  groupId: string;
}

/** A customer added to a group, until the expiry if it has one. */
export interface CustomerGroupMember {
  customerId: string;
  addedAt: string;
  expiresAt?: string;
}

/** Page of the members of a customer group. */
export type CustomerGroupMemberPage = Page<CustomerGroupMember>;

/** The members of a customer group, a page at a time. */
export interface ListCustomerGroupMembersRequest {
  groupId: string;
  limit?: number;
  after?: string;
}

/** Adds a customer to a group, or changes the expiry of a member. */
export interface AddCustomerGroupMemberRequest {
  groupId: string;
  customerId: string;
  expiresAt?: string;
}

/** Customer to take out of a group. */
export interface RemoveCustomerGroupMemberRequest {
  groupId: string;
  customerId: string;
}

/** A rule set or a single permission given to a group or a customer, until the expiry if it has one. */
export interface CustomerGrant {
  id: string;
  subject: CustomerGrantSubject;
  subjectId: string;
  ruleSetId?: string;
  permission?: string;
  expiresAt?: string;
  createdAt: string;
}

/** The grants given to one group or one customer. */
export interface CustomerGrantList {
  items: CustomerGrant[];
}

/** Group or customer whose grants are listed. */
export interface ListCustomerGrantsRequest {
  subject: CustomerGrantSubject;
  subjectId: string;
}

/** Gives a rule set or a single permission to a group or a customer. */
export interface CreateCustomerGrantRequest {
  subject: CustomerGrantSubject;
  subjectId: string;
  ruleSetId?: string;
  permission?: string;
  expiresAt?: string;
}

/** Grant to take back. */
export interface RevokeCustomerGrantRequest {
  grantId: string;
}

/** Customer whose access the staff reads. */
export interface GetCustomerAccessRequest {
  customerId: string;
}

/** A customer's effective permissions, with the groups and the grants they come from. */
export interface CustomerAccess {
  customerId: string;
  permissions: string[];
  groupIds: string[];
  grants: CustomerGrant[];
}

/** The effective permissions of a customer at its business. */
export interface CustomerPermissionSet {
  permissions: string[];
}

/** Customer of a business whose permissions another service reads. */
export interface GetCustomerPermissionsInput {
  tenantId: string;
  customerId: string;
}
