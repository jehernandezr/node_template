import {
  Access,
  defineRoute,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { Permission } from '../enums/access.enum.ts';
import { IdentityErrorCode, IdentityRoute } from '../enums/identifiers.enum.ts';
import {
  AddCustomerGroupMemberRequestSchema,
  CreateCustomerGrantRequestSchema,
  CreateCustomerGroupRequestSchema,
  CreateCustomerRuleSetRequestSchema,
  CustomerAccessSchema,
  CustomerGrantListSchema,
  CustomerGrantSchema,
  CustomerGroupListSchema,
  CustomerGroupMemberPageSchema,
  CustomerGroupSchema,
  CustomerPermissionDefinitionSchema,
  CustomerPermissionListSchema,
  CustomerPermissionSetSchema,
  CustomerRuleSetListSchema,
  CustomerRuleSetSchema,
  DefineCustomerPermissionRequestSchema,
  DeleteCustomerGroupRequestSchema,
  DeleteCustomerPermissionRequestSchema,
  DeleteCustomerRuleSetRequestSchema,
  GetCustomerAccessRequestSchema,
  ListCustomerGrantsRequestSchema,
  ListCustomerGroupMembersRequestSchema,
  RemoveCustomerGroupMemberRequestSchema,
  RevokeCustomerGrantRequestSchema,
  UpdateCustomerGroupRequestSchema,
  UpdateCustomerRuleSetRequestSchema,
} from '../schemas/customer-access.schema.ts';
import { SessionGuardErrors } from './session-guard.errors.ts';

const forbidden = [...SessionGuardErrors, PlatformErrorCode.AuthForbidden];

/** `GET /v1/customer/me/access`: the permissions the signed-in customer has at its business. */
export const GetCustomerOwnAccessRoute = defineRoute({
  id: IdentityRoute.GetCustomerOwnAccess,
  method: HttpMethod.Get,
  path: '/v1/customer/me/access',
  response: CustomerPermissionSetSchema,
  errors: SessionGuardErrors,
  access: Access.customer(),
  description: 'Returns the effective permissions of the signed-in customer.',
});

/** `GET /v1/customers/{customerId}/access`: a customer's effective permissions, with the groups and grants behind them. */
export const GetCustomerAccessRoute = defineRoute({
  id: IdentityRoute.GetCustomerAccess,
  method: HttpMethod.Get,
  path: '/v1/customers/{customerId}/access',
  request: GetCustomerAccessRequestSchema,
  response: CustomerAccessSchema,
  errors: [...forbidden, PlatformErrorCode.ResourceNotFound],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomersRead],
  }),
  description:
    'Returns the effective permissions of a customer of the business and where each one comes from.',
});

/** `GET /v1/customer-access/permissions`: the business catalog of customer permissions. */
export const ListCustomerPermissionsRoute = defineRoute({
  id: IdentityRoute.ListCustomerPermissions,
  method: HttpMethod.Get,
  path: '/v1/customer-access/permissions',
  response: CustomerPermissionListSchema,
  errors: forbidden,
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomersRead],
  }),
  description: 'Lists the permissions the business defined for its customers.',
});

/** `PUT /v1/customer-access/permissions/{key}`: defines a customer permission, or changes its description. */
export const DefineCustomerPermissionRoute = defineRoute({
  id: IdentityRoute.DefineCustomerPermission,
  method: HttpMethod.Put,
  path: '/v1/customer-access/permissions/{key}',
  request: DefineCustomerPermissionRequestSchema,
  response: CustomerPermissionDefinitionSchema,
  errors: [...forbidden, IdentityErrorCode.CustomerAccessLimitReached],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description:
    'Adds a permission to the business catalog, or changes the description of one it has.',
});

/** `DELETE /v1/customer-access/permissions/{key}`: removes a customer permission no rule set or grant uses. */
export const DeleteCustomerPermissionRoute = defineRoute({
  id: IdentityRoute.DeleteCustomerPermission,
  method: HttpMethod.Delete,
  path: '/v1/customer-access/permissions/{key}',
  request: DeleteCustomerPermissionRequestSchema,
  errors: [
    ...forbidden,
    IdentityErrorCode.CustomerAccessPermissionInUse,
    PlatformErrorCode.ResourceNotFound,
  ],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description:
    'Removes a permission from the business catalog. A permission still in a rule set or a grant is not removed.',
});

/** `GET /v1/customer-access/rule-sets`: the rule sets of the business. */
export const ListCustomerRuleSetsRoute = defineRoute({
  id: IdentityRoute.ListCustomerRuleSets,
  method: HttpMethod.Get,
  path: '/v1/customer-access/rule-sets',
  response: CustomerRuleSetListSchema,
  errors: forbidden,
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomersRead],
  }),
  description: 'Lists the rule sets of the business with their permissions.',
});

/** `POST /v1/customer-access/rule-sets`: creates a rule set from permissions of the catalog. */
export const CreateCustomerRuleSetRoute = defineRoute({
  id: IdentityRoute.CreateCustomerRuleSet,
  method: HttpMethod.Post,
  path: '/v1/customer-access/rule-sets',
  request: CreateCustomerRuleSetRequestSchema,
  response: CustomerRuleSetSchema,
  successStatus: 201,
  errors: [
    ...forbidden,
    IdentityErrorCode.AccessNameTaken,
    IdentityErrorCode.CustomerAccessPermissionUnknown,
    IdentityErrorCode.CustomerAccessLimitReached,
  ],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description:
    'Creates a named set of customer permissions from the business catalog.',
});

/** `PUT /v1/customer-access/rule-sets/{ruleSetId}`: replaces the name and permissions of a rule set. */
export const UpdateCustomerRuleSetRoute = defineRoute({
  id: IdentityRoute.UpdateCustomerRuleSet,
  method: HttpMethod.Put,
  path: '/v1/customer-access/rule-sets/{ruleSetId}',
  request: UpdateCustomerRuleSetRequestSchema,
  response: CustomerRuleSetSchema,
  errors: [
    ...forbidden,
    IdentityErrorCode.AccessNameTaken,
    IdentityErrorCode.CustomerAccessPermissionUnknown,
    PlatformErrorCode.ResourceNotFound,
  ],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description:
    'Replaces the name and permissions of a rule set; every grant of the set changes with it.',
});

/** `DELETE /v1/customer-access/rule-sets/{ruleSetId}`: deletes a rule set and its grants. */
export const DeleteCustomerRuleSetRoute = defineRoute({
  id: IdentityRoute.DeleteCustomerRuleSet,
  method: HttpMethod.Delete,
  path: '/v1/customer-access/rule-sets/{ruleSetId}',
  request: DeleteCustomerRuleSetRequestSchema,
  errors: [...forbidden, PlatformErrorCode.ResourceNotFound],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description:
    'Deletes a rule set of the business and takes back every grant of it.',
});

/** `GET /v1/customer-access/groups`: the customer groups of the business. */
export const ListCustomerGroupsRoute = defineRoute({
  id: IdentityRoute.ListCustomerGroups,
  method: HttpMethod.Get,
  path: '/v1/customer-access/groups',
  response: CustomerGroupListSchema,
  errors: forbidden,
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomersRead],
  }),
  description: 'Lists the customer groups of the business.',
});

/** `POST /v1/customer-access/groups`: creates a customer group. */
export const CreateCustomerGroupRoute = defineRoute({
  id: IdentityRoute.CreateCustomerGroup,
  method: HttpMethod.Post,
  path: '/v1/customer-access/groups',
  request: CreateCustomerGroupRequestSchema,
  response: CustomerGroupSchema,
  successStatus: 201,
  errors: [
    ...forbidden,
    IdentityErrorCode.AccessNameTaken,
    IdentityErrorCode.CustomerAccessLimitReached,
  ],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description:
    'Creates a customer group; a group for every customer holds all customers without adding them.',
});

/** `PUT /v1/customer-access/groups/{groupId}`: replaces the name of a group and whether it holds every customer. */
export const UpdateCustomerGroupRoute = defineRoute({
  id: IdentityRoute.UpdateCustomerGroup,
  method: HttpMethod.Put,
  path: '/v1/customer-access/groups/{groupId}',
  request: UpdateCustomerGroupRequestSchema,
  response: CustomerGroupSchema,
  errors: [
    ...forbidden,
    IdentityErrorCode.AccessNameTaken,
    PlatformErrorCode.ResourceNotFound,
  ],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description:
    'Replaces the name of a customer group and whether it holds every customer.',
});

/** `DELETE /v1/customer-access/groups/{groupId}`: deletes a customer group with its members and grants. */
export const DeleteCustomerGroupRoute = defineRoute({
  id: IdentityRoute.DeleteCustomerGroup,
  method: HttpMethod.Delete,
  path: '/v1/customer-access/groups/{groupId}',
  request: DeleteCustomerGroupRequestSchema,
  errors: [...forbidden, PlatformErrorCode.ResourceNotFound],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description: 'Deletes a customer group, its members and its grants.',
});

/** `GET /v1/customer-access/groups/{groupId}/members`: the customers added to a group, a page at a time. */
export const ListCustomerGroupMembersRoute = defineRoute({
  id: IdentityRoute.ListCustomerGroupMembers,
  method: HttpMethod.Get,
  path: '/v1/customer-access/groups/{groupId}/members',
  request: ListCustomerGroupMembersRequestSchema,
  response: CustomerGroupMemberPageSchema,
  errors: [
    ...forbidden,
    PlatformErrorCode.ResourceNotFound,
    PlatformErrorCode.ValidationInvalidInput,
  ],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomersRead],
  }),
  description: 'Lists the customers added to a group, a page at a time.',
});

/** `PUT /v1/customer-access/groups/{groupId}/members/{customerId}`: adds a customer to a group, optionally until an expiry. */
export const AddCustomerGroupMemberRoute = defineRoute({
  id: IdentityRoute.AddCustomerGroupMember,
  method: HttpMethod.Put,
  path: '/v1/customer-access/groups/{groupId}/members/{customerId}',
  request: AddCustomerGroupMemberRequestSchema,
  errors: [
    ...forbidden,
    IdentityErrorCode.CustomerAccessExpiryInPast,
    PlatformErrorCode.ResourceNotFound,
  ],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description: 'Adds a customer to a group, or changes the expiry of a member.',
});

/** `DELETE /v1/customer-access/groups/{groupId}/members/{customerId}`: takes a customer out of a group. */
export const RemoveCustomerGroupMemberRoute = defineRoute({
  id: IdentityRoute.RemoveCustomerGroupMember,
  method: HttpMethod.Delete,
  path: '/v1/customer-access/groups/{groupId}/members/{customerId}',
  request: RemoveCustomerGroupMemberRequestSchema,
  errors: [...forbidden, PlatformErrorCode.ResourceNotFound],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description: 'Takes a customer out of a group.',
});

/** `GET /v1/customer-access/grants`: the grants given to one group or one customer. */
export const ListCustomerGrantsRoute = defineRoute({
  id: IdentityRoute.ListCustomerGrants,
  method: HttpMethod.Get,
  path: '/v1/customer-access/grants',
  request: ListCustomerGrantsRequestSchema,
  response: CustomerGrantListSchema,
  errors: [...forbidden, PlatformErrorCode.ValidationInvalidInput],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomersRead],
  }),
  description:
    'Lists the grants given to one group or one customer, expired ones included.',
});

/** `POST /v1/customer-access/grants`: gives a rule set or a single permission to a group or a customer. */
export const CreateCustomerGrantRoute = defineRoute({
  id: IdentityRoute.CreateCustomerGrant,
  method: HttpMethod.Post,
  path: '/v1/customer-access/grants',
  request: CreateCustomerGrantRequestSchema,
  response: CustomerGrantSchema,
  successStatus: 201,
  errors: [
    ...forbidden,
    IdentityErrorCode.CustomerAccessGrantInvalid,
    IdentityErrorCode.CustomerAccessExpiryInPast,
    IdentityErrorCode.CustomerAccessPermissionUnknown,
    IdentityErrorCode.CustomerAccessLimitReached,
    PlatformErrorCode.ResourceNotFound,
  ],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description:
    'Gives a rule set or one permission of the catalog to a group or a customer, optionally until an expiry.',
});

/** `DELETE /v1/customer-access/grants/{grantId}`: takes a grant back. */
export const RevokeCustomerGrantRoute = defineRoute({
  id: IdentityRoute.RevokeCustomerGrant,
  method: HttpMethod.Delete,
  path: '/v1/customer-access/grants/{grantId}',
  request: RevokeCustomerGrantRequestSchema,
  errors: [...forbidden, PlatformErrorCode.ResourceNotFound],
  access: Access.authenticated({
    permissions: [Permission.IdentityCustomerAccessManage],
  }),
  description: 'Takes back a grant given to a group or a customer.',
});
