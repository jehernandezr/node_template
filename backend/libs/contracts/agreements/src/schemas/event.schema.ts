import { z } from 'zod';
import { IdSchema, TimestampSchema } from '@contracts/platform';
import type {
  AgreementAcceptedPayload,
  AgreementRevokedPayload,
} from '../types/event.type.ts';
import {
  AgreementSubjectSchema,
  AgreementTypeSchema,
} from './agreement.schema.ts';

const AgreementRefShape = {
  tenantId: IdSchema,
  userId: IdSchema,
  subject: AgreementSubjectSchema,
  agreementId: IdSchema,
  key: z.string().min(1),
  type: AgreementTypeSchema,
  acceptanceId: IdSchema,
};

export const AgreementAcceptedPayloadSchema = z
  .object({
    ...AgreementRefShape,
    versionId: IdSchema,
    version: z.int().min(1),
    acceptedAt: TimestampSchema,
  })
  .describe(
    'A person accepted a version, for themselves or for their tenant.',
  ) satisfies z.ZodType<AgreementAcceptedPayload>;

export const AgreementRevokedPayloadSchema = z
  .object({ ...AgreementRefShape, revokedAt: TimestampSchema })
  .describe(
    'A revocable consent was withdrawn.',
  ) satisfies z.ZodType<AgreementRevokedPayload>;
