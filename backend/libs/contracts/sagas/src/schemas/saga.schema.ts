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
import { SagaIntervention, SagaType } from '../enums/identifiers.enum.ts';
import type {
  InterveneSagaRequest,
  SagaInterventionResult,
  DeleteAccountState,
  GetSagaRequest,
  MoveTenantState,
  SagaLookup,
  SagaSummary,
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

export const SagaInterventionSchema = z
  .enum(SagaIntervention)
  .describe(
    'What an operator does to a stopped saga.',
  ) satisfies z.ZodType<SagaIntervention>;

export const InterveneSagaRequestSchema = z
  .strictObject({
    tenantId: IdSchema,
    sagaId: IdSchema,
    intervention: SagaInterventionSchema,
    reason: z.string().trim().min(1).max(300),
  })
  .describe(
    'What an operator decided for a stopped saga of a tenant, and why.',
  ) satisfies z.ZodType<InterveneSagaRequest>;

export const SagaInterventionResultSchema = z
  .object({ sagaId: IdSchema, status: SagaStatusSchema })
  .describe(
    'The saga after the intervention.',
  ) satisfies z.ZodType<SagaInterventionResult>;

export const SagaLookupSchema = z
  .object({ saga: SagaSummarySchema.nullable() })
  .describe(
    'A saga, or null when it does not exist.',
  ) satisfies z.ZodType<SagaLookup>;
