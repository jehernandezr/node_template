import { DeviceSignatureSchema } from '@contracts/identity';
import { z } from 'zod';
import { IdSchema, TimestampSchema } from '@contracts/platform';
import { AgreementsLimits } from '../constants/agreements.constants.ts';
import {
  AcceptanceMethod,
  AgreementChange,
  AgreementRequirement,
  AgreementSubject,
  AgreementType,
  AudienceKind,
} from '../enums/agreements.enum.ts';
import type {
  AcceptAgreementRequest,
  AcceptanceCodeProof,
  AcceptanceCodeView,
  IssueAcceptanceCodeRequest,
  AcceptanceList,
  AcceptanceView,
  AgreementDefinition,
  AgreementList,
  AgreementVersionInput,
  AgreementVersionView,
  AgreementView,
  Audience,
  CheckPendingInput,
  PendingAgreement,
  PendingAgreements,
  PublishAgreementVersionInput,
  RevokeAgreementRequest,
} from '../types/agreement.type.ts';

export const AgreementTypeSchema = z
  .enum(AgreementType)
  .describe('Kind of document.') satisfies z.ZodType<AgreementType>;

export const AgreementSubjectSchema = z
  .enum(AgreementSubject)
  .describe(
    'Who the agreement binds: each person or the tenant.',
  ) satisfies z.ZodType<AgreementSubject>;

export const AgreementRequirementSchema = z
  .enum(AgreementRequirement)
  .describe(
    'Whether what the agreement protects is blocked until it is accepted.',
  ) satisfies z.ZodType<AgreementRequirement>;

export const AgreementChangeSchema = z
  .enum(AgreementChange)
  .describe(
    'A major change asks for a new acceptance; a minor one does not.',
  ) satisfies z.ZodType<AgreementChange>;

export const AudienceKindSchema = z
  .enum(AudienceKind)
  .describe('Who a version applies to.') satisfies z.ZodType<AudienceKind>;

export const AcceptanceMethodSchema = z
  .enum(AcceptanceMethod)
  .describe(
    'How the acceptance was given.',
  ) satisfies z.ZodType<AcceptanceMethod>;

const KeySchema = z
  .string()
  .min(1)
  .max(AgreementsLimits.keyMax)
  .regex(/^[a-z][a-z0-9-]*$/)
  .describe('Stable key of the agreement, in kebab-case.');

const TitleSchema = z.string().trim().min(1).max(AgreementsLimits.titleMax);

const LanguageSchema = z
  .string()
  .max(AgreementsLimits.languageMax)
  .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/)
  .describe('BCP 47 language tag of the document.');

const Sha256Schema = z
  .string()
  .regex(/^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$/)
  .describe('Standard base64 of the SHA-256 of the document.');

const VersionNumberSchema = z.int().min(1);

export const AudienceSchema = z
  .strictObject({
    kind: AudienceKindSchema,
    value: z.string().min(1).max(AgreementsLimits.audienceValueMax).optional(),
  })
  .refine(
    (audience) =>
      (audience.kind === AudienceKind.Everyone) ===
      (audience.value === undefined),
    {
      path: ['value'],
      message: 'everyone takes no value; tenant, role and region need one',
    },
  )
  .describe(
    'Everyone, or the tenant, role or region named in value.',
  ) satisfies z.ZodType<Audience>;

export const AgreementDefinitionSchema = z
  .strictObject({
    key: KeySchema,
    type: AgreementTypeSchema,
    subject: AgreementSubjectSchema,
    requirement: AgreementRequirementSchema,
    revocable: z.boolean(),
    title: TitleSchema,
    method: AcceptanceMethodSchema,
  })
  .describe(
    'The stable part of an agreement, shared by its versions.',
  ) satisfies z.ZodType<AgreementDefinition>;

export const AgreementVersionInputSchema = z
  .strictObject({
    fileId: IdSchema,
    sha256: Sha256Schema,
    language: LanguageSchema,
    effectiveAt: TimestampSchema,
    change: AgreementChangeSchema,
    graceDays: z.int().min(0).max(AgreementsLimits.graceDaysMax),
    audiences: z
      .array(AudienceSchema)
      .min(1)
      .max(AgreementsLimits.audiencesMax),
  })
  .describe(
    'A new immutable version: its document in files, the hash, language, effective date, change type, grace period and audiences.',
  ) satisfies z.ZodType<AgreementVersionInput>;

export const PublishAgreementVersionInputSchema = z
  .strictObject({
    agreement: AgreementDefinitionSchema,
    version: AgreementVersionInputSchema,
  })
  .describe(
    'An agreement, created on its first version, and the version to append.',
  ) satisfies z.ZodType<PublishAgreementVersionInput>;

export const AgreementVersionViewSchema = z
  .object({
    ...AgreementVersionInputSchema.shape,
    versionId: IdSchema,
    agreementId: IdSchema,
    version: VersionNumberSchema,
    publishedAt: TimestampSchema,
  })
  .describe('A published version.') satisfies z.ZodType<AgreementVersionView>;

export const AgreementViewSchema = z
  .object({
    ...AgreementDefinitionSchema.shape,
    agreementId: IdSchema,
    versions: z.array(AgreementVersionViewSchema),
  })
  .describe(
    'An agreement with its versions, oldest first.',
  ) satisfies z.ZodType<AgreementView>;

export const AgreementListSchema = z
  .object({ items: z.array(AgreementViewSchema) })
  .describe('Every agreement.') satisfies z.ZodType<AgreementList>;

export const PendingAgreementSchema = z
  .object({
    agreementId: IdSchema,
    key: KeySchema,
    type: AgreementTypeSchema,
    subject: AgreementSubjectSchema,
    requirement: AgreementRequirementSchema,
    revocable: z.boolean(),
    title: TitleSchema,
    versionId: IdSchema,
    version: VersionNumberSchema,
    fileId: IdSchema,
    sha256: Sha256Schema,
    language: LanguageSchema,
    method: AcceptanceMethodSchema,
    blocking: z.boolean(),
    dueAt: TimestampSchema.optional(),
  })
  .describe(
    'A version to accept; blocking tells whether what it protects is already blocked, dueAt when a grace period ends.',
  ) satisfies z.ZodType<PendingAgreement>;

export const PendingAgreementsSchema = z
  .object({ items: z.array(PendingAgreementSchema) })
  .describe(
    'The versions the person and the tenant still have to accept.',
  ) satisfies z.ZodType<PendingAgreements>;

export const CheckPendingInputSchema = z
  .strictObject({
    tenantId: IdSchema,
    userId: IdSchema,
    homeTenantId: IdSchema,
    roles: z.array(z.string().min(1).max(AgreementsLimits.audienceValueMax)),
    region: z.string().min(1).max(AgreementsLimits.audienceValueMax),
    types: z.array(AgreementTypeSchema).optional(),
  })
  .describe(
    'The person, their active tenant, roles and region, and optionally the agreement types to check.',
  ) satisfies z.ZodType<CheckPendingInput>;

export const AcceptanceCodeProofSchema = z
  .strictObject({
    codeId: IdSchema,
    code: z
      .string()
      .regex(new RegExp(`^[0-9]{${AgreementsLimits.codeLength}}$`)),
  })
  .describe(
    'The code sent to the person and the id it was issued with.',
  ) satisfies z.ZodType<AcceptanceCodeProof>;

export const AcceptAgreementRequestSchema = z
  .strictObject({
    versionId: IdSchema,
    sha256: Sha256Schema,
    code: AcceptanceCodeProofSchema.optional(),
    device: DeviceSignatureSchema.optional(),
  })
  .describe(
    'The version accepted, the hash of the document the person was shown and the code or device signature its method needs.',
  ) satisfies z.ZodType<AcceptAgreementRequest>;

export const IssueAcceptanceCodeRequestSchema = z
  .strictObject({ versionId: IdSchema })
  .describe(
    'The version the code accepts.',
  ) satisfies z.ZodType<IssueAcceptanceCodeRequest>;

export const AcceptanceCodeViewSchema = z
  .object({ codeId: IdSchema, expiresAt: TimestampSchema })
  .describe(
    'The id of the code sent by email and until when it can be used.',
  ) satisfies z.ZodType<AcceptanceCodeView>;

export const RevokeAgreementRequestSchema = z
  .strictObject({ agreementId: IdSchema })
  .describe(
    'The agreement whose consent is withdrawn.',
  ) satisfies z.ZodType<RevokeAgreementRequest>;

export const AcceptanceViewSchema = z
  .object({
    acceptanceId: IdSchema,
    agreementId: IdSchema,
    key: KeySchema,
    title: TitleSchema,
    revocable: z.boolean(),
    versionId: IdSchema,
    version: VersionNumberSchema,
    subject: AgreementSubjectSchema,
    acceptedBy: IdSchema,
    method: AcceptanceMethodSchema,
    acceptedAt: TimestampSchema,
    revokedAt: TimestampSchema.optional(),
    evidenceFileId: IdSchema.optional(),
  })
  .describe(
    'An acceptance with its agreement, if it was withdrawn, when, and its evidence PDF once stored.',
  ) satisfies z.ZodType<AcceptanceView>;

export const AcceptanceListSchema = z
  .object({ items: z.array(AcceptanceViewSchema) })
  .describe(
    'The acceptances of the person and of the active tenant, newest first.',
  ) satisfies z.ZodType<AcceptanceList>;
