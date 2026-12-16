import { Compensation, defineRpc } from '@contracts/platform';
import { IdentityErrorCode, IdentityRpc } from '../enums/identifiers.enum.ts';
import {
  GetUserAccessInputSchema,
  RevokedSessionsSchema,
  RevokeUserSessionsInputSchema,
  UserAccessSchema,
} from '../schemas/session.schema.ts';
import {
  CustomerPermissionSetSchema,
  GetCustomerPermissionsInputSchema,
} from '../schemas/customer-access.schema.ts';

/** Revokes all of a user's sessions. Used by backoffice and the security sagas. */
export const RevokeUserSessionsRpc = defineRpc({
  id: IdentityRpc.RevokeUserSessions,
  input: RevokeUserSessionsInputSchema,
  output: RevokedSessionsSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Revoking sessions is not undone for security: the user signs in again.',
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 3000,
  description: 'Revokes all sessions of a user and publishes the event.',
});

/** Reads a user's effective access in a tenant. */
export const GetUserAccessRpc = defineRpc({
  id: IdentityRpc.GetUserAccess,
  input: GetUserAccessInputSchema,
  output: UserAccessSchema,
  idempotent: true,
  mutating: false,
  errors: [IdentityErrorCode.UserNotFound],
  description:
    'Returns permissions, roles, features and flags of a user in a tenant.',
});

/** Reads the effective permissions of a customer at its business; an unknown or inactive customer has none. */
export const GetCustomerPermissionsRpc = defineRpc({
  id: IdentityRpc.GetCustomerPermissions,
  input: GetCustomerPermissionsInputSchema,
  output: CustomerPermissionSetSchema,
  idempotent: true,
  mutating: false,
  errors: [],
  timeoutMs: 3000,
  description:
    'Returns the effective permissions of a customer of a business, for the services that check them.',
});
