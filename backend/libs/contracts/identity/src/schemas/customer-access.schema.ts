import { z } from 'zod';
import {
  CursorSchema,
  IdSchema,
  PageLimitSchema,
  pageOf,
  TimestampSchema,
} from '@contracts/platform';
import { IdentityLimits } from '../constants/identity.constants.ts';
import { CustomerGrantSubject } from '../enums/customer.enum.ts';
import type {
  AddCustomerGroupMemberRequest,
  CreateCustomerGrantRequest,
  CreateCustomerGroupRequest,
  CreateCustomerRuleSetRequest,
  CustomerAccess,
  CustomerGrant,
  CustomerGrantList,
  CustomerGroup,
  CustomerGroupList,
  CustomerGroupMember,
  CustomerGroupMemberPage,
  CustomerPermissionDefinition,
  CustomerPermissionList,
  CustomerPermissionSet,
  CustomerRuleSet,
  CustomerRuleSetList,
  DefineCustomerPermissionRequest,
  DeleteCustomerGroupRequest,
  DeleteCustomerPermissionRequest,
  DeleteCustomerRuleSetRequest,
  GetCustomerAccessRequest,
  GetCustomerPermissionsInput,
  ListCustomerGrantsRequest,
  ListCustomerGroupMembersRequest,
  RemoveCustomerGroupMemberRequest,
  RevokeCustomerGrantRequest,
  UpdateCustomerGroupRequest,
  UpdateCustomerRuleSetRequest,
} from '../types/customer-access.type.ts';

export const CustomerPermissionKeySchema = z
  .string()
  .min(3)
  .max(IdentityLimits.customerPermissionKeyMaxLength)
  .regex(/^[a-z][a-z0-9-]*(:[a-z][a-z0-9-]*){1,3}$/)
  .describe(
    'Key of a customer permission: two to four lowercase parts joined by colons, such as `orders:place`.',
  ) satisfies z.ZodType<string>;

const CustomerPermissionKeysSchema = z
  .array(CustomerPermissionKeySchema)
  .max(IdentityLimits.maxPermissionsPerRole);

const CustomerAccessNameSchema = z
  .string()
  .min(1)
  .max(IdentityLimits.groupNameMaxLength);

export const CustomerGrantSubjectSchema = z
  .enum(CustomerGrantSubject)
  .describe(
    'Who a customer grant is given to.',
  ) satisfies z.ZodType<CustomerGrantSubject>;

export const CustomerPermissionDefinitionSchema = z
  .object({
    key: CustomerPermissionKeySchema,
    description: z
      .string()
      .max(IdentityLimits.customerPermissionDescriptionMaxLength),
  })
  .describe(
    'A permission the business defines for its customers.',
  ) satisfies z.ZodType<CustomerPermissionDefinition>;

export const CustomerPermissionListSchema = z
  .object({
    items: z
      .array(CustomerPermissionDefinitionSchema)
      .max(IdentityLimits.maxCustomerPermissions),
  })
  .describe(
    'The business catalog of customer permissions.',
  ) satisfies z.ZodType<CustomerPermissionList>;

export const DefineCustomerPermissionRequestSchema = z
  .strictObject({
    key: CustomerPermissionKeySchema,
    description: z
      .string()
      .max(IdentityLimits.customerPermissionDescriptionMaxLength),
  })
  .describe(
    'Definition of a customer permission, or a new description for it.',
  ) satisfies z.ZodType<DefineCustomerPermissionRequest>;

export const DeleteCustomerPermissionRequestSchema = z
  .strictObject({ key: CustomerPermissionKeySchema })
  .describe(
    'Customer permission to remove from the catalog.',
  ) satisfies z.ZodType<DeleteCustomerPermissionRequest>;

export const CustomerRuleSetSchema = z
  .object({
    id: IdSchema,
    name: CustomerAccessNameSchema,
    permissions: CustomerPermissionKeysSchema,
  })
  .describe(
    'A named set of customer permissions, granted as a whole.',
  ) satisfies z.ZodType<CustomerRuleSet>;

export const CustomerRuleSetListSchema = z
  .object({
    items: z
      .array(CustomerRuleSetSchema)
      .max(IdentityLimits.maxCustomerRuleSets),
  })
  .describe(
    'The rule sets of the business.',
  ) satisfies z.ZodType<CustomerRuleSetList>;

export const CreateCustomerRuleSetRequestSchema = z
  .strictObject({
    name: CustomerAccessNameSchema,
    permissions: CustomerPermissionKeysSchema,
  })
  .describe(
    'Creation of a rule set.',
  ) satisfies z.ZodType<CreateCustomerRuleSetRequest>;

export const UpdateCustomerRuleSetRequestSchema = z
  .strictObject({
    ruleSetId: IdSchema,
    name: CustomerAccessNameSchema,
    permissions: CustomerPermissionKeysSchema,
  })
  .describe(
    'New name and permissions of a rule set.',
  ) satisfies z.ZodType<UpdateCustomerRuleSetRequest>;

export const DeleteCustomerRuleSetRequestSchema = z
  .strictObject({ ruleSetId: IdSchema })
  .describe(
    'Rule set to delete, with its grants.',
  ) satisfies z.ZodType<DeleteCustomerRuleSetRequest>;

export const CustomerGroupSchema = z
  .object({
    id: IdSchema,
    name: CustomerAccessNameSchema,
    everyCustomer: z.boolean(),
  })
  .describe(
    'A group of customers; a group for every customer holds all of them.',
  ) satisfies z.ZodType<CustomerGroup>;

export const CustomerGroupListSchema = z
  .object({
    items: z.array(CustomerGroupSchema).max(IdentityLimits.maxCustomerGroups),
  })
  .describe(
    'The customer groups of the business.',
  ) satisfies z.ZodType<CustomerGroupList>;

export const CreateCustomerGroupRequestSchema = z
  .strictObject({
    name: CustomerAccessNameSchema,
    everyCustomer: z.boolean(),
  })
  .describe(
    'Creation of a customer group.',
  ) satisfies z.ZodType<CreateCustomerGroupRequest>;

export const UpdateCustomerGroupRequestSchema = z
  .strictObject({
    groupId: IdSchema,
    name: CustomerAccessNameSchema,
    everyCustomer: z.boolean(),
  })
  .describe(
    'New name of a customer group and whether it holds every customer.',
  ) satisfies z.ZodType<UpdateCustomerGroupRequest>;

export const DeleteCustomerGroupRequestSchema = z
  .strictObject({ groupId: IdSchema })
  .describe(
    'Customer group to delete, with its members and grants.',
  ) satisfies z.ZodType<DeleteCustomerGroupRequest>;

export const CustomerGroupMemberSchema = z
  .object({
    customerId: IdSchema,
    addedAt: TimestampSchema,
    expiresAt: TimestampSchema.optional(),
  })
  .describe(
    'A customer in a group, until the expiry if it has one.',
  ) satisfies z.ZodType<CustomerGroupMember>;

export const CustomerGroupMemberPageSchema = pageOf(
  CustomerGroupMemberSchema,
  'Page of the members of a customer group.',
) satisfies z.ZodType<CustomerGroupMemberPage>;

export const ListCustomerGroupMembersRequestSchema = z
  .strictObject({
    groupId: IdSchema,
    limit: PageLimitSchema.optional(),
    after: CursorSchema.optional(),
  })
  .describe(
    'The members of a customer group, a page at a time.',
  ) satisfies z.ZodType<ListCustomerGroupMembersRequest>;

export const AddCustomerGroupMemberRequestSchema = z
  .strictObject({
    groupId: IdSchema,
    customerId: IdSchema,
    expiresAt: TimestampSchema.optional(),
  })
  .describe(
    'A customer to add to a group, or a new expiry for a member.',
  ) satisfies z.ZodType<AddCustomerGroupMemberRequest>;

export const RemoveCustomerGroupMemberRequestSchema = z
  .strictObject({ groupId: IdSchema, customerId: IdSchema })
  .describe(
    'Customer to take out of a group.',
  ) satisfies z.ZodType<RemoveCustomerGroupMemberRequest>;

export const CustomerGrantSchema = z
  .object({
    id: IdSchema,
    subject: CustomerGrantSubjectSchema,
    subjectId: IdSchema,
    ruleSetId: IdSchema.optional(),
    permission: CustomerPermissionKeySchema.optional(),
    expiresAt: TimestampSchema.optional(),
    createdAt: TimestampSchema,
  })
  .describe(
    'A rule set or a single permission given to a group or a customer.',
  ) satisfies z.ZodType<CustomerGrant>;

export const CustomerGrantListSchema = z
  .object({
    items: z
      .array(CustomerGrantSchema)
      .max(IdentityLimits.maxCustomerGrantsPerSubject),
  })
  .describe(
    'The grants given to one group or one customer.',
  ) satisfies z.ZodType<CustomerGrantList>;

export const ListCustomerGrantsRequestSchema = z
  .strictObject({
    subject: CustomerGrantSubjectSchema,
    subjectId: IdSchema,
  })
  .describe(
    'Group or customer whose grants are listed.',
  ) satisfies z.ZodType<ListCustomerGrantsRequest>;

export const CreateCustomerGrantRequestSchema = z
  .strictObject({
    subject: CustomerGrantSubjectSchema,
    subjectId: IdSchema,
    ruleSetId: IdSchema.optional(),
    permission: CustomerPermissionKeySchema.optional(),
    expiresAt: TimestampSchema.optional(),
  })
  .describe(
    'A rule set or a single permission to give to a group or a customer; exactly one of the two.',
  ) satisfies z.ZodType<CreateCustomerGrantRequest>;

export const RevokeCustomerGrantRequestSchema = z
  .strictObject({ grantId: IdSchema })
  .describe(
    'Grant to take back.',
  ) satisfies z.ZodType<RevokeCustomerGrantRequest>;

export const GetCustomerAccessRequestSchema = z
  .strictObject({ customerId: IdSchema })
  .describe(
    'Customer whose access is read.',
  ) satisfies z.ZodType<GetCustomerAccessRequest>;

const EffectivePermissionsSchema = z
  .array(CustomerPermissionKeySchema)
  .max(IdentityLimits.maxCustomerPermissions);

export const CustomerAccessSchema = z
  .object({
    customerId: IdSchema,
    permissions: EffectivePermissionsSchema,
    groupIds: z.array(IdSchema).max(IdentityLimits.maxCustomerGroups),
    grants: z
      .array(CustomerGrantSchema)
      .max(
        IdentityLimits.maxCustomerGrantsPerSubject *
          (IdentityLimits.maxCustomerGroups + 1),
      ),
  })
  .describe(
    'Effective permissions of a customer, with the groups and grants they come from.',
  ) satisfies z.ZodType<CustomerAccess>;

export const CustomerPermissionSetSchema = z
  .object({ permissions: EffectivePermissionsSchema })
  .describe(
    'Effective permissions of a customer at its business.',
  ) satisfies z.ZodType<CustomerPermissionSet>;

export const GetCustomerPermissionsInputSchema = z
  .strictObject({ tenantId: IdSchema, customerId: IdSchema })
  .describe(
    'Customer of a business whose permissions are read.',
  ) satisfies z.ZodType<GetCustomerPermissionsInput>;
