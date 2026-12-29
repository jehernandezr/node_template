import { z } from 'zod';
import {
  IdSchema,
  TenantDirectoryEntrySchema,
  TenantMoveReturnSchema,
  TenantSagaDirection,
  TenantSagaLimits,
  TenantSagaSchema,
  TenantSagaStatus,
  TimestampSchema,
  UserRefSchema,
} from '@contracts/platform';
import { CreateTenantRequestSchema } from '@contracts/identity';
import {
  SagaIntervention,
  SagaStepStatus,
  SagaType,
} from '../enums/identifiers.enum.ts';
import type {
  InterveneSagaRequest,
  SagaInterventionResult,
  DeleteAccountState,
  GetSagaRequest,
  MoveTenantState,
  RegionSaga,
  RegionSagas,
  SagaDetail,
  SagaDetailLookup,
  SagaLookup,
  SagaStep,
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

export const RegionSagaSchema = TenantSagaSchema.extend({
  tenantId: IdSchema.nullable(),
}).describe(
  'An unfinished saga of the region with its tenant, null outside any tenant.',
) satisfies z.ZodType<RegionSaga>;

export const RegionSagasSchema = z
  .strictObject({
    sagas: z.array(RegionSagaSchema).max(TenantSagaLimits.maxListed),
  })
  .describe(
    'The unfinished sagas of every tenant, newest first.',
  ) satisfies z.ZodType<RegionSagas>;

export const SagaStepSchema = z
  .strictObject({
    stepIndex: z.number().int().nonnegative(),
    call: TenantSagaSchema.shape.type,
    direction: z.enum(TenantSagaDirection),
    status: z.enum(SagaStepStatus),
    errorCode: TenantSagaSchema.shape.lastErrorCode,
    startedAt: TimestampSchema,
    finishedAt: TimestampSchema.nullable(),
  })
  .describe('One entry of a saga step journal.') satisfies z.ZodType<SagaStep>;

export const SagaDetailSchema = RegionSagaSchema.extend({
  traceId: z
    .string()
    .regex(/^[0-9a-f]{32}$/)
    .nullable(),
  steps: z.array(SagaStepSchema),
}).describe(
  'A saga with its trace and its step journal, in run order.',
) satisfies z.ZodType<SagaDetail>;

export const SagaDetailLookupSchema = z
  .strictObject({ saga: SagaDetailSchema.nullable() })
  .describe(
    'A saga with its steps, or null when it does not exist.',
  ) satisfies z.ZodType<SagaDetailLookup>;
