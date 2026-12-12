import { z } from 'zod';
import {
  IdSchema,
  TenantDirectoryEntrySchema,
  TenantMoveReturnSchema,
  TenantSagaStatus,
  TimestampSchema,
  UserRefSchema,
} from '@contracts/platform';
import { CreateTenantRequestSchema } from '@contracts/identity';
import { SagasLimits } from '../constants/sagas.constants.ts';
import { SagaType } from '../enums/identifiers.enum.ts';
import type {
  DeleteAccountState,
  GetSagaRequest,
  MoveTenantState,
  SagaLookup,
  SagaSummary,
  DeleteAccountStart,
  MoveTenantStart,
  SagaStart,
  StartSagaPayload,
  TenantOnboardingStart,
  TenantOnboardingState,
} from '../types/saga.type.ts';

export const SagaTypeSchema = z
  .enum(SagaType)
  .describe('Saga the platform runs.') satisfies z.ZodType<SagaType>;

export const SagaStatusSchema = z
  .enum(TenantSagaStatus)
  .describe('Status of a saga.') satisfies z.ZodType<TenantSagaStatus>;

export const TenantOnboardingStateSchema = z
  .strictObject({
    tenantId: IdSchema,
    slug: CreateTenantRequestSchema.shape.slug,
    name: CreateTenantRequestSchema.shape.name,
    region: CreateTenantRequestSchema.shape.region.unwrap(),
    owner: UserRefSchema,
    welcomeId: IdSchema,
    directory: TenantDirectoryEntrySchema,
  })
  .describe(
    'Tenant to create, its owner and the placement identity chose.',
  ) satisfies z.ZodType<TenantOnboardingState>;

export const DeleteAccountStateSchema = z
  .strictObject({ user: UserRefSchema })
  .describe(
    'User whose account is deleted.',
  ) satisfies z.ZodType<DeleteAccountState>;

export const MoveTenantStateSchema = TenantMoveReturnSchema.describe(
  'Tenant move and where the tenant lived before it.',
) satisfies z.ZodType<MoveTenantState>;

export const TenantOnboardingStartSchema = z
  .strictObject({
    type: z.literal(SagaType.TenantOnboarding),
    state: TenantOnboardingStateSchema,
  })
  .describe(
    'Start of the onboarding of a tenant.',
  ) satisfies z.ZodType<TenantOnboardingStart>;

export const DeleteAccountStartSchema = z
  .strictObject({
    type: z.literal(SagaType.DeleteAccount),
    state: DeleteAccountStateSchema,
  })
  .describe(
    'Start of the deletion of an account.',
  ) satisfies z.ZodType<DeleteAccountStart>;

export const MoveTenantStartSchema = z
  .strictObject({
    type: z.literal(SagaType.MoveTenant),
    state: MoveTenantStateSchema,
  })
  .describe(
    'Start of the move of a tenant.',
  ) satisfies z.ZodType<MoveTenantStart>;

export const SagaStartSchema = z
  .discriminatedUnion('type', [
    TenantOnboardingStartSchema,
    DeleteAccountStartSchema,
    MoveTenantStartSchema,
  ])
  .describe(
    'One saga type with its initial state.',
  ) satisfies z.ZodType<SagaStart>;

export const StartSagaPayloadSchema = z
  .strictObject({
    sagaId: IdSchema,
    tenantId: IdSchema,
    requestedBy: IdSchema,
    deadlineMs: z
      .number()
      .int()
      .positive()
      .max(SagasLimits.maxDeadlineHours * 60 * 60 * 1_000)
      .optional(),
    saga: SagaStartSchema,
  })
  .describe(
    'A saga to start: its id, tenant, requester, deadline, type and initial state.',
  ) satisfies z.ZodType<StartSagaPayload>;

export const GetSagaRequestSchema = z
  .strictObject({ sagaId: IdSchema })
  .describe('Saga to query.') satisfies z.ZodType<GetSagaRequest>;

export const SagaSummarySchema = z
  .object({
    sagaId: IdSchema,
    type: SagaTypeSchema,
    status: SagaStatusSchema,
    startedAt: TimestampSchema,
    finishedAt: TimestampSchema.nullable(),
  })
  .describe('Status of a saga.') satisfies z.ZodType<SagaSummary>;

export const SagaLookupSchema = z
  .object({ saga: SagaSummarySchema.nullable() })
  .describe(
    'A saga, or null when it does not exist.',
  ) satisfies z.ZodType<SagaLookup>;
