import { z } from 'zod';
import {
  CursorSchema,
  IdSchema,
  PageLimitSchema,
  pageOf,
  TimestampSchema,
} from '@contracts/platform';
import { IdentityLimits } from '../constants/identity.constants.ts';
import {
  CustomerGuestMode,
  CustomerSignUpMode,
} from '../enums/customer.enum.ts';
import {
  MembershipChangeKind,
  TenantKind,
  TenantLifecycle,
  TenantRole,
} from '../enums/tenant.enum.ts';
import type {
  CreateTenantInput,
  CreateTenantRequest,
  DeleteTenantInput,
  ListTenantsInput,
  MyTenantPage,
  MyTenantSummary,
  ReactivateTenantInput,
  SuspendTenantInput,
  SwitchTenantRequest,
  TenantDeletionLaunch,
  TenantRpcResult,
  TenantListItem,
  TenantListPage,
  TenantCount,
  TenantRefInput,
  TenantSummary,
  UpdateTenantRequest,
} from '../types/tenant.type.ts';

export const TenantRoleSchema = z
  .enum(TenantRole)
  .describe('System role of a tenant.') satisfies z.ZodType<TenantRole>;

export const TenantKindSchema = z
  .enum(TenantKind)
  .describe('Tenant type.') satisfies z.ZodType<TenantKind>;

export const TenantLifecycleSchema = z
  .enum(TenantLifecycle)
  .describe('Lifecycle of a tenant.') satisfies z.ZodType<TenantLifecycle>;

export const MembershipChangeKindSchema = z
  .enum(MembershipChangeKind)
  .describe(
    'What changed in the membership of a user.',
  ) satisfies z.ZodType<MembershipChangeKind>;

export const CustomerSignUpModeSchema = z
  .enum(CustomerSignUpMode)
  .describe(
    'Whether people can sign up by themselves as customers of the business.',
  ) satisfies z.ZodType<CustomerSignUpMode>;

export const CustomerGuestModeSchema = z
  .enum(CustomerGuestMode)
  .describe(
    'Whether people can buy from the business as guests, without an account.',
  ) satisfies z.ZodType<CustomerGuestMode>;

/** Human-readable tenant identifier: lowercase letters, digits and inner hyphens. */
export const TenantSlugSchema = z
  .string()
  .min(IdentityLimits.tenantSlugMinLength)
  .max(IdentityLimits.tenantSlugMaxLength)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .describe('Readable identifier of the tenant.') satisfies z.ZodType<string>;

const TenantNameFieldSchema = z
  .string()
  .min(1)
  .max(IdentityLimits.tenantNameMaxLength);

const TenantRegionFieldSchema = z
  .string()
  .min(1)
  .max(IdentityLimits.regionMaxLength);

const GuestRetentionDaysSchema = z
  .number()
  .int()
  .min(1)
  .max(IdentityLimits.customerGuestRetentionMaxDays);

const ReasonFieldSchema = z.string().min(1).max(IdentityLimits.reasonMaxLength);

export const TenantSummarySchema = z
  .object({
    id: IdSchema,
    slug: TenantSlugSchema,
    name: TenantNameFieldSchema,
    region: TenantRegionFieldSchema,
    kind: TenantKindSchema,
    status: TenantLifecycleSchema,
    customerSignUp: CustomerSignUpModeSchema,
    customerGuests: CustomerGuestModeSchema,
    customerGuestRetentionDays: GuestRetentionDaysSchema.nullable(),
  })
  .describe(
    'Tenant visible to its members.',
  ) satisfies z.ZodType<TenantSummary>;

export const TenantListItemSchema = TenantSummarySchema.extend({
  createdAt: TimestampSchema,
}).describe(
  'Tenant in the list of tenants of the platform.',
) satisfies z.ZodType<TenantListItem>;

export const TenantListPageSchema = pageOf(TenantListItemSchema)
  .extend({ partial: z.boolean() })
  .describe(
    'Page of the tenants of the region; partial when a shard did not answer.',
  ) satisfies z.ZodType<TenantListPage>;

export const TenantCountSchema = z
  .strictObject({
    tenants: z.number().int().nonnegative(),
    partial: z.boolean(),
  })
  .describe(
    'How many tenants the region has; partial when a shard did not answer.',
  ) satisfies z.ZodType<TenantCount>;

export const ListTenantsInputSchema = z
  .strictObject({
    status: TenantLifecycleSchema.optional(),
    search: z
      .string()
      .min(1)
      .max(IdentityLimits.tenantNameMaxLength)
      .optional(),
    limit: PageLimitSchema.optional(),
    after: CursorSchema.optional(),
  })
  .describe(
    'Filters and cursor of the list of tenants of the region.',
  ) satisfies z.ZodType<ListTenantsInput>;

export const CreateTenantRequestSchema = z
  .strictObject({
    slug: TenantSlugSchema,
    name: TenantNameFieldSchema,
    region: TenantRegionFieldSchema.optional(),
  })
  .describe(
    'Creation of a tenant by the user.',
  ) satisfies z.ZodType<CreateTenantRequest>;

export const UpdateTenantRequestSchema = z
  .strictObject({
    name: TenantNameFieldSchema.optional(),
    customerSignUp: CustomerSignUpModeSchema.optional(),
    customerGuests: CustomerGuestModeSchema.optional(),
    customerGuestRetentionDays: GuestRetentionDaysSchema.nullable().optional(),
  })
  .describe(
    'Partial changes of the current tenant.',
  ) satisfies z.ZodType<UpdateTenantRequest>;

export const MyTenantSummarySchema = z
  .object({
    id: IdSchema,
    slug: TenantSlugSchema,
    name: TenantNameFieldSchema,
    kind: TenantKindSchema,
    status: TenantLifecycleSchema,
    joinedAt: TimestampSchema,
  })
  .describe(
    'Tenant of the user with the date they joined.',
  ) satisfies z.ZodType<MyTenantSummary>;

export const MyTenantPageSchema = pageOf(
  MyTenantSummarySchema,
  'Page of the user tenants.',
) satisfies z.ZodType<MyTenantPage>;

export const SwitchTenantRequestSchema = z
  .strictObject({ tenantId: IdSchema })
  .describe(
    'Tenant the open session switches to.',
  ) satisfies z.ZodType<SwitchTenantRequest>;

export const TenantRpcResultSchema = z
  .object({ tenantId: IdSchema, status: TenantLifecycleSchema })
  .describe(
    'Result of an RPC on the lifecycle of a tenant.',
  ) satisfies z.ZodType<TenantRpcResult>;

export const CreateTenantInputSchema = z
  .strictObject({
    tenantId: IdSchema,
    slug: TenantSlugSchema,
    name: TenantNameFieldSchema,
    region: TenantRegionFieldSchema,
    kind: TenantKindSchema,
    ownerUserId: IdSchema,
  })
  .describe(
    'Creates a tenant being provisioned with its owner.',
  ) satisfies z.ZodType<CreateTenantInput>;

export const TenantRefInputSchema = z
  .strictObject({ tenantId: IdSchema })
  .describe('Tenant to query or change.') satisfies z.ZodType<TenantRefInput>;

export const DeleteTenantInputSchema = z
  .strictObject({
    tenantId: IdSchema,
    requestedBy: IdSchema,
    reason: ReasonFieldSchema,
  })
  .describe(
    'Closes a company for good, which an operator asks for.',
  ) satisfies z.ZodType<DeleteTenantInput>;

export const TenantDeletionLaunchSchema = z
  .object({ erasureId: IdSchema, sagaId: IdSchema })
  .describe(
    'A started tenant deletion: the erasure every service runs and the saga that drives it.',
  ) satisfies z.ZodType<TenantDeletionLaunch>;

export const SuspendTenantInputSchema = z
  .strictObject({
    tenantId: IdSchema,
    reason: ReasonFieldSchema.optional(),
  })
  .describe(
    'Suspends a tenant and revokes its tokens.',
  ) satisfies z.ZodType<SuspendTenantInput>;

export const ReactivateTenantInputSchema = z
  .strictObject({
    tenantId: IdSchema,
    reason: ReasonFieldSchema.optional(),
  })
  .describe(
    'Reactivates a suspended tenant.',
  ) satisfies z.ZodType<ReactivateTenantInput>;
