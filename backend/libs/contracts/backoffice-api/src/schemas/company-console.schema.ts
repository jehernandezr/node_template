import { z } from 'zod';
import { TenantBillingSummarySchema } from '@contracts/billing';
import {
  IdentityLimits,
  TenantLifecycleSchema,
  TenantListItemSchema,
  TenantSummarySchema,
} from '@contracts/identity';
import {
  CursorSchema,
  IdSchema,
  PageLimitSchema,
  pageOf,
  TenantMoveLimits,
  TenantDirectoryPlacementSchema,
  TenantSagaSchema,
  TenantSagaLimits,
} from '@contracts/platform';
import { SagaInterventionSchema } from '@contracts/sagas';
import { BackofficeApiLimits } from '../constants/backoffice-api.constants.ts';
import type {
  RegionOverview,
  CompanyBilling,
  ChangeCompanyStatusRequest,
  RevokeMemberSessionsRequest,
  InterveneCompanySagaRequest,
  CompanyConsole,
  CompanyPage,
  CompanyProfile,
  CompanyStatus,
  CompanyServicePlacement,
  CompanyServiceSagas,
  GetCompanyConsoleRequest,
  ListCompaniesRequest,
  ListCompanyMoveTargetsRequest,
  DeleteCompanyRequest,
  MoveCompanyRequest,
} from '../types/company-console.type.ts';

export const ServiceNameSchema = z
  .string()
  .min(1)
  .max(BackofficeApiLimits.serviceNameMaxLength);

export const ListCompaniesRequestSchema = z
  .strictObject({
    status: TenantLifecycleSchema.optional(),
    q: z.string().min(1).max(IdentityLimits.tenantNameMaxLength).optional(),
    limit: PageLimitSchema.optional(),
    after: CursorSchema.optional(),
  })
  .describe(
    'Filters and cursor of the list of companies of the region.',
  ) satisfies z.ZodType<ListCompaniesRequest>;

export const CompanyPageSchema = pageOf(TenantListItemSchema)
  .extend({ partial: z.boolean() })
  .describe(
    'Page of companies of the region; partial when a shard did not answer.',
  ) satisfies z.ZodType<CompanyPage>;

export const ChangeCompanyStatusRequestSchema = z
  .strictObject({
    tenantId: IdSchema,
    reason: z.string().trim().min(1).max(IdentityLimits.reasonMaxLength),
  })
  .describe(
    'Company whose status the operator changes and why.',
  ) satisfies z.ZodType<ChangeCompanyStatusRequest>;

export const RevokeMemberSessionsRequestSchema = z
  .strictObject({ tenantId: IdSchema, userId: IdSchema })
  .describe(
    'Member of a company whose sessions the operator revokes everywhere.',
  ) satisfies z.ZodType<RevokeMemberSessionsRequest>;

export const InterveneCompanySagaRequestSchema = z
  .strictObject({
    tenantId: IdSchema,
    sagaId: IdSchema,
    intervention: SagaInterventionSchema,
    reason: z.string().trim().min(1).max(IdentityLimits.reasonMaxLength),
  })
  .describe(
    'Stopped saga of a company, what the operator decides for it and why.',
  ) satisfies z.ZodType<InterveneCompanySagaRequest>;

export const DeleteCompanyRequestSchema = z
  .strictObject({
    tenantId: IdSchema,
    reason: z.string().trim().min(1).max(IdentityLimits.reasonMaxLength),
  })
  .describe(
    'Suspended company the operator closes for good, and why.',
  ) satisfies z.ZodType<DeleteCompanyRequest>;

export const MoveCompanyRequestSchema = z
  .strictObject({
    tenantId: IdSchema,
    targetGroup: z.string().min(1).max(TenantMoveLimits.targetMaxLength),
    reason: z.string().trim().min(1).max(IdentityLimits.reasonMaxLength),
  })
  .describe(
    'Company the operator moves, the shard group it moves to and why.',
  ) satisfies z.ZodType<MoveCompanyRequest>;

export const ListCompanyMoveTargetsRequestSchema = z
  .strictObject({ tenantId: IdSchema })
  .describe(
    'Company whose move targets are listed.',
  ) satisfies z.ZodType<ListCompanyMoveTargetsRequest>;

export const CompanyStatusSchema = z
  .strictObject({ tenantId: IdSchema, status: TenantLifecycleSchema })
  .describe(
    'Status of a company after the operator changed it.',
  ) satisfies z.ZodType<CompanyStatus>;

export const GetCompanyConsoleRequestSchema = z
  .strictObject({ tenantId: IdSchema })
  .describe(
    'Company whose console is read.',
  ) satisfies z.ZodType<GetCompanyConsoleRequest>;

export const CompanyServicePlacementSchema = z
  .strictObject({
    service: ServiceNameSchema,
    available: z.boolean(),
    placement: TenantDirectoryPlacementSchema.nullable(),
  })
  .describe(
    'Where one service routes the company, or null when it does not hold it or did not answer.',
  ) satisfies z.ZodType<CompanyServicePlacement>;

export const CompanyServiceSagasSchema = z
  .strictObject({
    service: ServiceNameSchema,
    available: z.boolean(),
    sagas: z.array(TenantSagaSchema).max(TenantSagaLimits.maxListed),
  })
  .describe(
    'The unfinished sagas of the company in one service.',
  ) satisfies z.ZodType<CompanyServiceSagas>;

export const CompanyProfileSchema = z
  .strictObject({
    available: z.boolean(),
    tenant: TenantSummarySchema.nullable(),
  })
  .describe(
    'The company as identity holds it, or null when identity did not answer.',
  ) satisfies z.ZodType<CompanyProfile>;

export const CompanyBillingSchema = z
  .strictObject({
    available: z.boolean(),
    summary: TenantBillingSummarySchema.nullable(),
  })
  .describe(
    'Plan, usage and open invoices of the company, or null without a subscription.',
  ) satisfies z.ZodType<CompanyBilling>;

export const CompanyConsoleSchema = z
  .strictObject({
    tenantId: IdSchema,
    company: CompanyProfileSchema,
    placements: z.array(CompanyServicePlacementSchema).nullable(),
    sagas: z.array(CompanyServiceSagasSchema).nullable(),
    billing: CompanyBillingSchema.nullable(),
  })
  .describe(
    'The company console; a panel is null when the platform roles of the operator do not see it.',
  ) satisfies z.ZodType<CompanyConsole>;

export const RegionOverviewSchema = z
  .strictObject({
    tenants: z.number().int().nonnegative(),
    tenantsPartial: z.boolean(),
    sagasNeedingIntervention: z.number().int().nonnegative(),
    deadLetterMessages: z.number().int().nonnegative(),
  })
  .describe(
    'Counts of the region: tenants, sagas that need a person and dead-lettered messages.',
  ) satisfies z.ZodType<RegionOverview>;
