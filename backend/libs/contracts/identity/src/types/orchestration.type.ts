import type { Page, UserRef } from '@contracts/platform';
import type { ClientPlatform } from '../enums/auth.enum.ts';
import type { Permission } from '../enums/access.enum.ts';
import type { DeviceSignatureFields } from './device.type.ts';

/** 202 response of `POST /v1/tenants`: the tenant is provisioned in a saga. */
export interface TenantCreation {
  tenantId: string;
  sagaId: string;
}

/** 202 response of `POST /v1/me/deletion`. */
export interface AccountDeletionStarted {
  sagaId: string;
}

/** Deletes a user's personal data. */
export interface EraseUserInput {
  userId: string;
}

export interface EraseUserResult {
  userId: string;
  /** Since when the user is erased; the purge deletes its data once the grace period ends. */
  erasedAt: string;
}

/** Input of the RPC that undoes the erase of a user before the purge. */
export interface RestoreUserInput {
  userId: string;
}

/** Result of undoing the erase of a user: whether it was still erased. */
export interface RestoreUserResult {
  userId: string;
  restored: boolean;
}

/** User whose push-enabled devices are requested. */
export interface ListPushTargetsInput {
  user: UserRef;
}

/** Device a push can be sent to. */
export interface PushTarget {
  deviceId: string;
  platform: ClientPlatform;
  pushToken: string;
}

export interface PushTargets {
  targets: PushTarget[];
}

/** Device token a push provider no longer accepts. */
export interface DropPushTokenInput {
  user: UserRef;
  deviceId: string;
  pushToken: string;
}

/** A signature another service received from a device of a person, with what it signed. */
export interface VerifyDeviceSignatureInput {
  userId: string;
  /** The route or action the device signed for. */
  action: string;
  /** Request values the signature covers after the nonce, in order. */
  bound: string[];
  signature: DeviceSignatureFields;
}

/** The trusted device of the person that signed. */
export interface VerifyDeviceSignatureResult {
  deviceId: string;
}

/** Whether the device still held that token and lost it. */
export interface DropPushTokenResult {
  dropped: boolean;
}

/** Members of a tenant that have a permission. */
export interface ListMembersByPermissionInput {
  tenantId: string;
  permission: Permission;
  limit?: number;
  after?: string;
}

export type UserRefPage = Page<UserRef>;

/** Payload of `identity.user.erased.v1`. */
export interface UserErasedPayload {
  userId: string;
  homeTenantId: string;
  erasedAt: string;
}

/** Input of the internal RPC that starts a tenant move for an operator. */
export interface StartTenantMoveInput {
  tenantId: string;
  /** Shard group the tenant moves to. */
  targetGroup: string;
  /** Operator who asked for the move. */
  requestedBy: string;
  /** Why the tenant moves, kept in the move log. */
  reason: string;
}

/** A started tenant move and the saga that runs it. */
export interface TenantMoveLaunch {
  moveId: string;
  sagaId: string;
}

/** A shard group a tenant can move to, and its region. */
export interface TenantMoveTargetOption {
  group: string;
  region: string;
}

/** The shard groups a tenant can move to. */
export interface TenantMoveTargetList {
  targets: TenantMoveTargetOption[];
}
