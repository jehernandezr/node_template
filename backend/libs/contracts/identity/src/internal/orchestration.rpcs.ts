import {
  Compensation,
  defineRpc,
  TenantMoveAckSchema,
  TenantMoveRefSchema,
} from '@contracts/platform';
import { IdentityErrorCode, IdentityRpc } from '../enums/identifiers.enum.ts';
import {
  EraseUserInputSchema,
  EraseUserResultSchema,
  RestoreUserInputSchema,
  RestoreUserResultSchema,
  VerifyDeviceSignatureInputSchema,
  VerifyDeviceSignatureResultSchema,
  ListMembersByPermissionInputSchema,
  DropPushTokenInputSchema,
  DropPushTokenResultSchema,
  ListPushTargetsInputSchema,
  PushTargetsSchema,
  StartTenantMoveInputSchema,
  TenantMoveLaunchSchema,
  TenantMoveTargetListSchema,
  UserRefPageSchema,
} from '../schemas/orchestration.schema.ts';
import {
  TenantRpcResultSchema,
  TenantRefInputSchema,
} from '../schemas/tenant.schema.ts';

/** Activates a tenant that finished provisioning. `DeactivateTenantRpc` undoes it. */
export const ActivateTenantRpc = defineRpc({
  id: IdentityRpc.ActivateTenant,
  input: TenantRefInputSchema,
  output: TenantRpcResultSchema,
  idempotent: true,
  compensatedBy: IdentityRpc.DeactivateTenant,
  errors: [IdentityErrorCode.TenantNotFound],
  timeoutMs: 3000,
  description: 'Activates a tenant being provisioned.',
});

/**
 * Undoes `ActivateTenantRpc`: an active tenant goes back to provisioning, so the onboarding saga can discard it. A
 * tenant in any other status is answered as it is.
 */
export const DeactivateTenantRpc = defineRpc({
  id: IdentityRpc.DeactivateTenant,
  input: TenantRefInputSchema,
  output: TenantRpcResultSchema,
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
 * grace period ends. `RestoreUserRpc` undoes it before the purge.
 */
export const EraseUserRpc = defineRpc({
  id: IdentityRpc.EraseUser,
  input: EraseUserInputSchema,
  output: EraseUserResultSchema,
  idempotent: true,
  compensatedBy: IdentityRpc.RestoreUser,
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 6_000,
  description:
    'Erases a user until the purge deletes its personal data; its sessions are revoked.',
});

/** Undoes `EraseUserRpc` before the purge. */
export const RestoreUserRpc = defineRpc({
  id: IdentityRpc.RestoreUser,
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
export const ListPushTargetsRpc = defineRpc({
  id: IdentityRpc.ListPushTargets,
  input: ListPushTargetsInputSchema,
  output: PushTargetsSchema,
  idempotent: true,
  mutating: false,
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 3000,
  description: 'Returns the devices of a user with a push token.',
});

/**
 * Removes a push token the provider answered as unregistered. The token is removed only if the device still holds it,
 * so a token the app registered since then stays. Used by notifications after a push.
 */
export const DropPushTokenRpc = defineRpc({
  id: IdentityRpc.DropPushToken,
  input: DropPushTokenInputSchema,
  output: DropPushTokenResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'The provider already rejected the token: the app registers a new one when it opens.',
  errors: [],
  timeoutMs: 3000,
  description: 'Removes a push token the provider no longer accepts.',
});

/** Lists the members of a tenant that have a permission. Used by notifications to choose recipients. */
export const ListMembersByPermissionRpc = defineRpc({
  id: IdentityRpc.ListMembersByPermission,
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
export const FinishTenantMoveRpc = defineRpc({
  id: IdentityRpc.FinishTenantMove,
  input: TenantMoveRefSchema,
  output: TenantMoveAckSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'A forward-only step at the end of the move saga: it is retried until completed and is not reverted.',
  timeoutMs: 3000,
  description: 'Marks a tenant move as switched in all services.',
});

/**
 * Starts the move of a tenant to another shard group for an operator, recording who asked and why in the move log. The
 * move is the `MoveTenant` saga, which undoes its own steps when it fails.
 */
export const StartTenantMoveRpc = defineRpc({
  id: IdentityRpc.StartTenantMove,
  input: StartTenantMoveInputSchema,
  output: TenantMoveLaunchSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'It starts the MoveTenant saga, which compensates its own steps; an operator undoes a started move by compensating that saga.',
  errors: [
    IdentityErrorCode.TenantNotFound,
    IdentityErrorCode.TenantMoveNotMovable,
    IdentityErrorCode.TenantMoveUnknownTarget,
    IdentityErrorCode.TenantMoveInProgress,
  ],
  timeoutMs: 5000,
  description: 'Starts the move of a tenant to another shard group.',
});

/** Lists the shard groups a tenant can move to, each one in a region of the deployment, without the one it lives in. */
export const ListTenantMoveTargetsRpc = defineRpc({
  id: IdentityRpc.ListTenantMoveTargets,
  input: TenantRefInputSchema,
  output: TenantMoveTargetListSchema,
  idempotent: true,
  mutating: false,
  timeoutMs: 3000,
  description: 'Lists the shard groups a tenant can move to.',
});

/**
 * Verifies a signature a device of a person made over an action and the values it binds, and spends its nonce. Used by
 * agreements to accept a document signed with the device's key. A retry with the same idempotency key gets the first
 * answer back, so spending the nonce does not turn a retry into a refusal.
 */
export const VerifyDeviceSignatureRpc = defineRpc({
  id: IdentityRpc.VerifyDeviceSignature,
  input: VerifyDeviceSignatureInputSchema,
  output: VerifyDeviceSignatureResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'It only spends the nonce of the signature, which must never be accepted twice.',
  errors: [IdentityErrorCode.DeviceSignatureInvalid],
  timeoutMs: 3000,
  description:
    'Verifies a device signature over an action and its bound values for a person, and spends its nonce.',
});
