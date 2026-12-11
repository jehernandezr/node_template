import { z } from 'zod';
import { TenantBillingSummarySchema } from '@contracts/billing';
import {
  IdSchema,
  TenantDirectoryPlacementSchema,
  TenantSagaSchema,
  TenantSagaLimits,
} from '@contracts/platform';
import { BackofficeApiLimits } from '../constants/backoffice-api.constants.ts';
import type {
  CompanyBilling,
  CompanyConsole,
  CompanyServicePlacement,
  CompanyServiceSagas,
  GetCompanyConsoleRequest,
} from '../types/company-console.type.ts';

const ServiceNameSchema = z
  .string()
  .min(1)
  .max(BackofficeApiLimits.serviceNameMaxLength);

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
    placements: z.array(CompanyServicePlacementSchema).nullable(),
    sagas: z.array(CompanyServiceSagasSchema).nullable(),
    billing: CompanyBillingSchema.nullable(),
  })
  .describe(
    'The company console; a panel is null when the platform roles of the operator do not see it.',
  ) satisfies z.ZodType<CompanyConsole>;
