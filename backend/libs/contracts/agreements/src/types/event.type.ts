import type {
  AgreementSubject,
  AgreementType,
} from '../enums/agreements.enum.ts';

export interface AgreementAcceptedPayload {
  tenantId: string;
  userId: string;
  subject: AgreementSubject;
  agreementId: string;
  key: string;
  type: AgreementType;
  versionId: string;
  version: number;
  acceptanceId: string;
  acceptedAt: string;
}

export interface AgreementRevokedPayload {
  tenantId: string;
  userId: string;
  subject: AgreementSubject;
  agreementId: string;
  key: string;
  type: AgreementType;
  acceptanceId: string;
  revokedAt: string;
}
