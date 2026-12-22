import { z } from 'zod';
import { ReconciliationLimits } from '../constants/reconciliation.constants.ts';
import {
  ReconciliationExceptionState,
  ReconciliationSide,
} from '../enums/reconciliation.enum.ts';
import type {
  ReconciliationException,
  ReconciliationExceptionAssignment,
  ReconciliationExceptionChange,
  ReconciliationExceptionList,
  ReconciliationExceptionResolution,
} from '../types/reconciliation.type.ts';
import { CurrencyCodeSchema } from './money.schema.ts';
import { TimestampSchema } from './timestamp.schema.ts';

const FieldSchema = z.string().min(1).max(ReconciliationLimits.fieldMaxLength);

const ResolutionSchema = z
  .string()
  .min(1)
  .max(ReconciliationLimits.resolutionMaxLength);

export const ReconciliationExceptionSchema = z
  .strictObject({
    exceptionId: FieldSchema,
    run: FieldSchema,
    side: z.enum(ReconciliationSide),
    movementId: FieldSchema,
    amount: z.string().regex(new RegExp(ReconciliationLimits.amountPattern)),
    currency: CurrencyCodeSchema,
    movementDate: TimestampSchema,
    reference: FieldSchema.nullable(),
    counterparty: FieldSchema.nullable(),
    state: z.enum(ReconciliationExceptionState),
    ownerId: FieldSchema.nullable(),
    resolution: ResolutionSchema.nullable(),
    resolvedBy: FieldSchema.nullable(),
    createdAt: TimestampSchema,
    resolvedAt: TimestampSchema.nullable(),
  })
  .describe(
    'A movement a reconciliation left unmatched: run, side, amount, owner and resolution.',
  ) satisfies z.ZodType<ReconciliationException>;

export const ReconciliationExceptionListSchema = z
  .strictObject({
    exceptions: z
      .array(ReconciliationExceptionSchema)
      .max(ReconciliationLimits.maxExceptions),
  })
  .describe(
    'The open reconciliation exceptions of a service, oldest first.',
  ) satisfies z.ZodType<ReconciliationExceptionList>;

export const ReconciliationExceptionAssignmentSchema = z
  .strictObject({ exceptionId: FieldSchema, ownerId: FieldSchema })
  .describe(
    'Gives an open reconciliation exception to a person.',
  ) satisfies z.ZodType<ReconciliationExceptionAssignment>;

export const ReconciliationExceptionResolutionSchema = z
  .strictObject({
    exceptionId: FieldSchema,
    resolvedBy: FieldSchema,
    resolution: ResolutionSchema,
  })
  .describe(
    'Closes an open reconciliation exception with what explains it.',
  ) satisfies z.ZodType<ReconciliationExceptionResolution>;

export const ReconciliationExceptionChangeSchema = z
  .strictObject({ exceptionId: FieldSchema, changed: z.boolean() })
  .describe(
    'Whether an assignment or resolution applied: false when the exception does not exist or is not open.',
  ) satisfies z.ZodType<ReconciliationExceptionChange>;
