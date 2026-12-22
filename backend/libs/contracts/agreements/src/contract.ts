import {
  defineServiceContract,
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineTenantMoveRpcs,
  defineScheduledJobRpcs,
  defineFeatureFlagRpcs,
} from '@contracts/platform';
import { AgreementsLimits } from './constants/agreements.constants.ts';
import {
  AcceptanceMethod,
  AgreementChange,
  AgreementRequirement,
  AgreementSubject,
  AgreementType,
  AudienceKind,
} from './enums/agreements.enum.ts';
import {
  AgreementsErrorCode,
  AgreementsEvent,
  AgreementsRoute,
  AgreementsRpc,
  AgreementsTopic,
  AgreementsQueue,
} from './enums/identifiers.enum.ts';
import { agreementsErrorCatalog } from './errors/agreements-error-catalog.ts';
import {
  AgreementAcceptedEvent,
  AgreementRevokedEvent,
  AgreementsEventsTopic,
  EvidenceQueue,
} from './events/index.ts';
import * as http from './http/index.ts';
import * as internal from './internal/index.ts';
import * as schemas from './schemas/index.ts';

/** The tenant move RPCs of agreements, with their exact type to register and call them. */
export const AgreementsTenantMoveRpcs = defineTenantMoveRpcs('agreements');

/** The tenant directory RPCs of agreements, with their exact type to register and call them. */
export const AgreementsTenantDirectoryRpcs =
  defineTenantDirectoryRpcs('agreements');

/** The agreements tenant directory describe call, with its exact type to register and call it. */
export const AgreementsTenantDirectoryDescribeRpc =
  defineTenantDirectoryDescribeRpc('agreements');

/** The scheduled job RPCs of agreements, with their exact type to register and call them. */
export const AgreementsScheduledJobRpcs = defineScheduledJobRpcs('agreements');

/** The feature flag RPCs of agreements, with their exact type to register and call them. */
export const AgreementsFeatureFlagRpcs = defineFeatureFlagRpcs('agreements');

/** Contract of the agreements service: versioned documents a person or a tenant accepts, with evidence. */
export const agreementsContract = defineServiceContract({
  service: 'agreements',
  description:
    'Terms, consents and contracts a person or a tenant accepts: immutable versions with audiences, acceptances with evidence, withdrawals and the events other services consume.',
  enums: {
    AgreementType,
    AgreementSubject,
    AgreementRequirement,
    AgreementChange,
    AudienceKind,
    AcceptanceMethod,
    AgreementsErrorCode,
    AgreementsRoute,
    AgreementsRpc,
    AgreementsEvent,
    AgreementsTopic,
    AgreementsQueue,
  },
  constants: { AgreementsLimits },
  schemas: {
    AgreementType: schemas.AgreementTypeSchema,
    AgreementSubject: schemas.AgreementSubjectSchema,
    AgreementRequirement: schemas.AgreementRequirementSchema,
    AgreementChange: schemas.AgreementChangeSchema,
    AudienceKind: schemas.AudienceKindSchema,
    AcceptanceMethod: schemas.AcceptanceMethodSchema,
    Audience: schemas.AudienceSchema,
    AgreementDefinition: schemas.AgreementDefinitionSchema,
    AgreementVersionInput: schemas.AgreementVersionInputSchema,
    PublishAgreementVersionInput: schemas.PublishAgreementVersionInputSchema,
    AgreementVersionView: schemas.AgreementVersionViewSchema,
    AgreementView: schemas.AgreementViewSchema,
    AgreementList: schemas.AgreementListSchema,
    PendingAgreement: schemas.PendingAgreementSchema,
    PendingAgreements: schemas.PendingAgreementsSchema,
    CheckPendingInput: schemas.CheckPendingInputSchema,
    AcceptAgreementRequest: schemas.AcceptAgreementRequestSchema,
    AcceptanceCodeProof: schemas.AcceptanceCodeProofSchema,
    IssueAcceptanceCodeRequest: schemas.IssueAcceptanceCodeRequestSchema,
    AcceptanceCodeView: schemas.AcceptanceCodeViewSchema,
    RevokeAgreementRequest: schemas.RevokeAgreementRequestSchema,
    AcceptanceView: schemas.AcceptanceViewSchema,
    AcceptanceList: schemas.AcceptanceListSchema,
    AgreementAcceptedPayload: schemas.AgreementAcceptedPayloadSchema,
    AgreementRevokedPayload: schemas.AgreementRevokedPayloadSchema,
  },
  routes: {
    listPending: http.ListPendingAgreementsRoute,
    listAcceptances: http.ListAcceptancesRoute,
    accept: http.AcceptAgreementRoute,
    acceptForTenant: http.AcceptTenantAgreementRoute,
    revoke: http.RevokeAgreementRoute,
    revokeForTenant: http.RevokeTenantAgreementRoute,
    issueCode: http.IssueAcceptanceCodeRoute,
  },
  rpcs: {
    ...AgreementsTenantMoveRpcs,
    ...AgreementsTenantDirectoryRpcs,
    tenantDirectoryDescribe: AgreementsTenantDirectoryDescribeRpc,
    ...AgreementsScheduledJobRpcs,
    ...AgreementsFeatureFlagRpcs,
    publishVersion: internal.PublishAgreementVersionRpc,
    listAgreements: internal.ListAgreementsRpc,
    checkPending: internal.CheckPendingAgreementsRpc,
  },
  events: {
    accepted: AgreementAcceptedEvent,
    revoked: AgreementRevokedEvent,
  },
  topics: { events: AgreementsEventsTopic },
  queues: { evidence: EvidenceQueue },
  errors: { AgreementsErrorCode: agreementsErrorCatalog },
});
