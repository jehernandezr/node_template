import { z } from 'zod';
import {
  CursorSchema,
  IdSchema,
  PageLimitSchema,
  pageOf,
  TenantMoveLimits,
  TimestampSchema,
  UserRefSchema,
} from '@contracts/platform';
import { IdentityLimits } from '../constants/identity.constants.ts';
import { Permission } from '../enums/access.enum.ts';
import { ClientPlatform } from '../enums/auth.enum.ts';
import type {
  AccountDeletionStarted,
  DropPushTokenInput,
  DropPushTokenResult,
  EraseUserInput,
  EraseUserResult,
  RestoreUserInput,
  RestoreUserResult,
  ListMembersByPermissionInput,
  ListPushTargetsInput,
  PushTarget,
  PushTargets,
  StartTenantMoveInput,
  TenantCreation,
  TenantMoveLaunch,
  TenantMoveTargetList,
  TenantMoveTargetOption,
  UserErasedPayload,
  UserRefPage,
  VerifyDeviceSignatureInput,
  VerifyDeviceSignatureResult,
} from '../types/orchestration.type.ts';
import { DeviceSignatureSchema } from './device.schema.ts';

export const TenantCreationSchema = z
  .object({ tenantId: IdSchema, sagaId: IdSchema })
  .describe(
    'Tenant being provisioned and the saga that activates it.',
  ) satisfies z.ZodType<TenantCreation>;

export const AccountDeletionStartedSchema = z
  .object({ sagaId: IdSchema })
  .describe(
    'Saga that deletes the user account.',
  ) satisfies z.ZodType<AccountDeletionStarted>;

export const EraseUserInputSchema = z
  .strictObject({ userId: IdSchema })
  .describe(
    'User whose personal data is erased.',
  ) satisfies z.ZodType<EraseUserInput>;

export const EraseUserResultSchema = z
  .object({ userId: IdSchema, erasedAt: TimestampSchema })
  .describe('Result of erasing a user.') satisfies z.ZodType<EraseUserResult>;

export const RestoreUserInputSchema = z
  .strictObject({ userId: IdSchema })
  .describe(
    'User whose erase is undone before the purge.',
  ) satisfies z.ZodType<RestoreUserInput>;

export const RestoreUserResultSchema = z
  .object({ userId: IdSchema, restored: z.boolean() })
  .describe(
    'Whether the user was still erased.',
  ) satisfies z.ZodType<RestoreUserResult>;

export const ListPushTargetsInputSchema = z
  .strictObject({ user: UserRefSchema })
  .describe(
    'User whose push devices are requested.',
  ) satisfies z.ZodType<ListPushTargetsInput>;

export const PushTargetSchema = z
  .object({
    deviceId: IdSchema,
    platform: z.enum(ClientPlatform),
    pushToken: z.string().min(1).max(IdentityLimits.devicePushTokenMaxLength),
  })
  .describe('Device that can receive a push.') satisfies z.ZodType<PushTarget>;

export const PushTargetsSchema = z
  .object({
    targets: z.array(PushTargetSchema).max(IdentityLimits.maxPushTargets),
  })
  .describe('Push devices of a user.') satisfies z.ZodType<PushTargets>;

export const DropPushTokenInputSchema = z
  .strictObject({
    user: UserRefSchema,
    deviceId: IdSchema,
    pushToken: z.string().min(1).max(IdentityLimits.devicePushTokenMaxLength),
  })
  .describe(
    'Device token a push provider rejected as no longer valid.',
  ) satisfies z.ZodType<DropPushTokenInput>;

export const DropPushTokenResultSchema = z
  .object({ dropped: z.boolean() })
  .describe(
    'Whether the device still held the token.',
  ) satisfies z.ZodType<DropPushTokenResult>;

export const VerifyDeviceSignatureInputSchema = z
  .strictObject({
    userId: IdSchema,
    action: z.string().min(1).max(IdentityLimits.deviceActionMaxLength),
    bound: z
      .array(z.string().min(1).max(IdentityLimits.deviceActionMaxLength))
      .max(IdentityLimits.deviceBoundValuesMax),
    signature: DeviceSignatureSchema,
  })
  .describe(
    'A device signature over an action and the values it binds, to verify for a person.',
  ) satisfies z.ZodType<VerifyDeviceSignatureInput>;

export const VerifyDeviceSignatureResultSchema = z
  .object({ deviceId: z.string().min(1) })
  .describe(
    'The public id of the trusted device that signed.',
  ) satisfies z.ZodType<VerifyDeviceSignatureResult>;

export const ListMembersByPermissionInputSchema = z
  .strictObject({
    tenantId: IdSchema,
    permission: z.enum(Permission),
    limit: PageLimitSchema.optional(),
    after: CursorSchema.optional(),
  })
  .describe(
    'Members of a tenant that have a permission.',
  ) satisfies z.ZodType<ListMembersByPermissionInput>;

export const UserRefPageSchema = pageOf(
  UserRefSchema,
  'Page of users.',
) satisfies z.ZodType<UserRefPage>;

export const UserErasedPayloadSchema = z
  .object({
    userId: IdSchema,
    homeTenantId: IdSchema,
    erasedAt: TimestampSchema,
  })
  .describe('A user was erased.') satisfies z.ZodType<UserErasedPayload>;

const MoveTargetFieldSchema = z
  .string()
  .min(1)
  .max(TenantMoveLimits.targetMaxLength);

export const StartTenantMoveInputSchema = z
  .strictObject({
    tenantId: IdSchema,
    targetGroup: MoveTargetFieldSchema,
    requestedBy: IdSchema,
    reason: z.string().min(1).max(IdentityLimits.reasonMaxLength),
  })
  .describe(
    'Starts the move of a tenant to another shard group for an operator.',
  ) satisfies z.ZodType<StartTenantMoveInput>;

export const TenantMoveLaunchSchema = z
  .object({ moveId: IdSchema, sagaId: IdSchema })
  .describe(
    'A started tenant move and the saga that runs it.',
  ) satisfies z.ZodType<TenantMoveLaunch>;

export const TenantMoveTargetOptionSchema = z
  .object({ group: MoveTargetFieldSchema, region: MoveTargetFieldSchema })
  .describe(
    'A shard group a tenant can move to, and its region.',
  ) satisfies z.ZodType<TenantMoveTargetOption>;

export const TenantMoveTargetListSchema = z
  .object({ targets: z.array(TenantMoveTargetOptionSchema) })
  .describe(
    'The shard groups a tenant can move to.',
  ) satisfies z.ZodType<TenantMoveTargetList>;
