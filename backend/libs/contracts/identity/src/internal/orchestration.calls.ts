import {
  Compensation,
  defineCall,
  TenantMoveAckSchema,
  TenantMoveRefSchema,
} from '@contracts/platform';
import { IdentityErrorCode, IdentityCall } from '../enums/identifiers.enum.ts';
import {
  EraseUserInputSchema,
  EraseUserResultSchema,
  RestoreUserInputSchema,
  RestoreUserResultSchema,
  ListMembersByPermissionInputSchema,
  ListPushTargetsInputSchema,
  PushTargetsSchema,
  UserRefPageSchema,
} from '../schemas/orchestration.schema.ts';
import {
  TenantCallResultSchema,
  TenantRefInputSchema,
} from '../schemas/tenant.schema.ts';

/** Activates a tenant that finished provisioning. `DeactivateTenantCall` undoes it. */
export const ActivateTenantCall = defineCall({
  id: IdentityCall.ActivateTenant,
  input: TenantRefInputSchema,
  output: TenantCallResultSchema,
  idempotent: true,
  compensatedBy: IdentityCall.DeactivateTenant,
  errors: [IdentityErrorCode.TenantNotFound],
  timeoutMs: 3000,
  description: 'Activates a tenant being provisioned.',
});

/**
 * Undoes `ActivateTenantCall`: an active tenant goes back to provisioning, so the onboarding saga can discard it. A
 * tenant in any other status is answered as it is.
 */
export const DeactivateTenantCall = defineCall({
  id: IdentityCall.DeactivateTenant,
  input: TenantRefInputSchema,
  output: TenantCallResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as the compensation of the activation: it undoes it and there is nothing left to undo.',
  errors: [IdentityErrorCode.TenantNotFound],
  timeoutMs: 3000,
  description: 'Returns an active tenant to provisioning.',
});

/**
 * Erases a user: its sessions are revoked and it stays hidden until the purge job deletes its personal data once the
 * grace period ends. `RestoreUserCall` undoes it before the purge.
 */
export const EraseUserCall = defineCall({
  id: IdentityCall.EraseUser,
  input: EraseUserInputSchema,
  output: EraseUserResultSchema,
  idempotent: true,
  compensatedBy: IdentityCall.RestoreUser,
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 6_000,
  description:
    'Erases a user until the purge deletes its personal data; its sessions are revoked.',
});

/** Undoes `EraseUserCall` before the purge. */
export const RestoreUserCall = defineCall({
  id: IdentityCall.RestoreUser,
  input: RestoreUserInputSchema,
  output: RestoreUserResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as the compensation of the erase: it undoes the erase and there is nothing left to undo.',
  errors: [],
  timeoutMs: 3_000,
  description: 'Undoes the erase of a user before the purge.',
});

/** Lists a user's push-enabled devices. Used by notifications for the push channel. */
export const ListPushTargetsCall = defineCall({
  id: IdentityCall.ListPushTargets,
  input: ListPushTargetsInputSchema,
  output: PushTargetsSchema,
  idempotent: true,
  mutating: false,
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 3000,
  description: 'Returns the devices of a user with a push token.',
});

/** Lists the members of a tenant that have a permission. Used by notifications to choose recipients. */
export const ListMembersByPermissionCall = defineCall({
  id: IdentityCall.ListMembersByPermission,
  input: ListMembersByPermissionInputSchema,
  output: UserRefPageSchema,
  idempotent: true,
  mutating: false,
  errors: [IdentityErrorCode.TenantNotFound],
  timeoutMs: 3000,
  description: 'Pages the members of a tenant that have a permission.',
});

/**
 * Closes a tenant move when every service already points to the target. It is the last step of `MoveTenant`: from
 * there the grace period runs before cleaning up the source.
 */
export const FinishTenantMoveCall = defineCall({
  id: IdentityCall.FinishTenantMove,
  input: TenantMoveRefSchema,
  output: TenantMoveAckSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'A forward-only step at the end of the move saga: it is retried until completed and is not reverted.',
  timeoutMs: 3000,
  description: 'Marks a tenant move as switched in all services.',
});
