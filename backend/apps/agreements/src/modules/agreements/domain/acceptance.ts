import type { AcceptanceMethod, AgreementSubject } from '@contracts/agreements';

/** What the request that gave an acceptance carried, kept as its evidence. */
export interface AcceptanceEvidence {
  readonly ip: string;
  readonly userAgent: string;
  readonly deviceId: string | null;
  readonly traceId: string | null;
  /** The device's signature, for an agreement signed with a device; `deviceId` is then the device that signed. */
  readonly signature: string | null;
}

/**
 * Who accepted which version and how. `tenantId` is the tenant bound by a tenant agreement, or the home tenant of the
 * person for an agreement that binds each person.
 */
export interface Acceptance {
  readonly id: string;
  readonly tenantId: string;
  readonly userId: string;
  readonly subject: AgreementSubject;
  readonly agreementId: string;
  readonly versionId: string;
  readonly version: number;
  readonly sha256: string;
  readonly method: AcceptanceMethod;
  readonly acceptedAt: Date;
  readonly revokedAt: Date | null;
  readonly evidence: AcceptanceEvidence;
  /** The evidence PDF in files, or `null` until agreements stores it. */
  readonly evidenceFileId: string | null;
}
