import { z } from 'zod';
import {
  ReconciliationExceptionSchema,
  ReconciliationLimits,
} from '@contracts/platform';
import { BackofficeApiLimits } from '../constants/backoffice-api.constants.ts';
import type {
  AssignReconciliationExceptionRequest,
  ReconciliationOverview,
  ResolveReconciliationExceptionRequest,
  ServiceReconciliationExceptions,
} from '../types/reconciliation.type.ts';
import { ServiceNameSchema } from './company-console.schema.ts';

const FieldSchema = z.string().min(1).max(ReconciliationLimits.fieldMaxLength);

export const ServiceReconciliationExceptionsSchema = z
  .strictObject({
    service: ServiceNameSchema,
    available: z.boolean(),
    exceptions: z
      .array(ReconciliationExceptionSchema)
      .max(ReconciliationLimits.maxExceptions),
  })
  .describe(
    'The open reconciliation exceptions of one service, empty and unavailable when it did not answer.',
  ) satisfies z.ZodType<ServiceReconciliationExceptions>;

export const ReconciliationOverviewSchema = z
  .strictObject({
    services: z
      .array(ServiceReconciliationExceptionsSchema)
      .max(BackofficeApiLimits.maxServices),
  })
  .describe(
    'The open reconciliation exceptions of every service that reconciles.',
  ) satisfies z.ZodType<ReconciliationOverview>;

export const AssignReconciliationExceptionRequestSchema = z
  .strictObject({
    service: ServiceNameSchema,
    exceptionId: FieldSchema,
    ownerId: FieldSchema,
  })
  .describe(
    'Gives an open reconciliation exception of a service to a person.',
  ) satisfies z.ZodType<AssignReconciliationExceptionRequest>;

export const ResolveReconciliationExceptionRequestSchema = z
  .strictObject({
    service: ServiceNameSchema,
    exceptionId: FieldSchema,
    resolution: z
      .string()
      .trim()
      .min(1)
      .max(ReconciliationLimits.resolutionMaxLength),
  })
  .describe(
    'Closes an open reconciliation exception of a service with what explains it.',
  ) satisfies z.ZodType<ResolveReconciliationExceptionRequest>;
