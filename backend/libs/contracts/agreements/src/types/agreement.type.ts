import type { DeviceSignatureFields } from '@contracts/identity';
import type {
  AcceptanceMethod,
  AgreementChange,
  AgreementRequirement,
  AgreementSubject,
  AgreementType,
  AudienceKind,
} from '../enums/agreements.enum.ts';

/** Who a version applies to; `value` names the tenant, role or region, and `everyone` has none. */
export interface Audience {
  kind: AudienceKind;
  value?: string;
}

/** The stable part of an agreement, shared by its versions. */
export interface AgreementDefinition {
  key: string;
  type: AgreementType;
  subject: AgreementSubject;
  requirement: AgreementRequirement;
  revocable: boolean;
  title: string;
  /** How an acceptance is given: a click, a click with a code sent to the person, or a registered device's signature. */
  method: AcceptanceMethod;
}

/** A new version of an agreement, with its document stored in files. */
export interface AgreementVersionInput {
  fileId: string;
  sha256: string;
  language: string;
  effectiveAt: string;
  change: AgreementChange;
  graceDays: number;
  audiences: Audience[];
}

export interface PublishAgreementVersionInput {
  agreement: AgreementDefinition;
  version: AgreementVersionInput;
}

export interface AgreementVersionView extends AgreementVersionInput {
  versionId: string;
  agreementId: string;
  version: number;
  publishedAt: string;
}

export interface AgreementView extends AgreementDefinition {
  agreementId: string;
  versions: AgreementVersionView[];
}

export interface AgreementList {
  items: AgreementView[];
}

/** A version the subject must accept, and whether what it protects is already blocked. */
export interface PendingAgreement {
  agreementId: string;
  key: string;
  type: AgreementType;
  subject: AgreementSubject;
  requirement: AgreementRequirement;
  revocable: boolean;
  title: string;
  versionId: string;
  version: number;
  fileId: string;
  sha256: string;
  language: string;
  method: AcceptanceMethod;
  blocking: boolean;
  dueAt?: string;
}

export interface PendingAgreements {
  items: PendingAgreement[];
}

/** The person and tenant the pending agreements are computed for. */
export interface CheckPendingInput {
  tenantId: string;
  userId: string;
  homeTenantId: string;
  roles: string[];
  region: string;
  types?: AgreementType[];
}

/** A code sent to the person, proving the acceptance comes from them. */
export interface AcceptanceCodeProof {
  codeId: string;
  code: string;
}

export interface AcceptAgreementRequest {
  versionId: string;
  sha256: string;
  /** Required when the agreement is accepted with a code. */
  code?: AcceptanceCodeProof;
  /**
   * Required when the agreement is signed with a device: its signature of the acceptance route id, then the version id
   * and the hash.
   */
  device?: DeviceSignatureFields;
}

export interface IssueAcceptanceCodeRequest {
  versionId: string;
}

/** A code sent by email to accept a version, and until when it can be used. */
export interface AcceptanceCodeView {
  codeId: string;
  expiresAt: string;
}

export interface RevokeAgreementRequest {
  agreementId: string;
}

export interface AcceptanceView {
  acceptanceId: string;
  agreementId: string;
  /** Key of the agreement. */
  key: string;
  /** Title of the agreement. */
  title: string;
  /** Whether the consent can be withdrawn. */
  revocable: boolean;
  versionId: string;
  version: number;
  subject: AgreementSubject;
  acceptedBy: string;
  method: AcceptanceMethod;
  acceptedAt: string;
  revokedAt?: string;
  /** The evidence PDF in files, locked against deletion; absent until agreements stores it. */
  evidenceFileId?: string;
}

export interface AcceptanceList {
  items: AcceptanceView[];
}
