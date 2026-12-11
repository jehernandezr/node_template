import { z } from 'zod';
import { TenantSagaLimits } from '../constants/tenant-sagas.constants.ts';
import { TenantSagaDirection } from '../enums/tenant-saga-direction.enum.ts';
import { TenantSagaStatus } from '../enums/tenant-saga-status.enum.ts';
import type { TenantSaga, TenantSagas } from '../types/tenant-sagas.type.ts';
import { IdSchema } from './id.schema.ts';
import { TimestampSchema } from './timestamp.schema.ts';

const FieldSchema = z.string().min(1).max(TenantSagaLimits.fieldMaxLength);

export const TenantSagaSchema = z
  .strictObject({
    sagaId: IdSchema,
    type: FieldSchema,
    status: z.enum(TenantSagaStatus),
    direction: z.enum(TenantSagaDirection),
    currentStep: z.number().int().nonnegative(),
    attempts: z.number().int().nonnegative(),
    lastErrorCode: FieldSchema.nullable(),
    startedAt: TimestampSchema,
    updatedAt: TimestampSchema,
  })
  .describe(
    'An unfinished saga of a tenant: type, status, direction, current step, attempts and last error.',
  ) satisfies z.ZodType<TenantSaga>;

export const TenantSagasSchema = z
  .strictObject({
    tenantId: IdSchema,
    sagas: z.array(TenantSagaSchema).max(TenantSagaLimits.maxListed),
  })
  .describe(
    'The unfinished sagas of a tenant in one service, newest first.',
  ) satisfies z.ZodType<TenantSagas>;
