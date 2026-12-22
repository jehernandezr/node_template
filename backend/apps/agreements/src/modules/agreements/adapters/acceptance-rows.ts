import type { AcceptanceMethod, AgreementSubject } from '@contracts/agreements';
import type { Acceptance } from '../domain/acceptance.ts';
import type { AcceptanceColumns } from './entities/acceptance-columns.ts';

/** Maps acceptances to the rows of either acceptance table and back. */
export class AcceptanceRows {
  /**
   * The row an acceptance is stored as, its evidence spread over columns.
   * @param acceptance Acceptance.
   * @returns Its row.
   */
  static rowOf(acceptance: Acceptance): AcceptanceColumns {
    return {
      id: acceptance.id,
      tenantId: acceptance.tenantId,
      userId: acceptance.userId,
      agreementId: acceptance.agreementId,
      versionId: acceptance.versionId,
      version: acceptance.version,
      sha256: acceptance.sha256,
      method: acceptance.method,
      acceptedAt: acceptance.acceptedAt,
      revokedAt: acceptance.revokedAt,
      ip: acceptance.evidence.ip,
      userAgent: acceptance.evidence.userAgent,
      deviceId: acceptance.evidence.deviceId,
      traceId: acceptance.evidence.traceId,
      signature: acceptance.evidence.signature,
      evidenceFileId: acceptance.evidenceFileId,
    };
  }

  /**
   * The acceptance a stored row holds; the table it came from gives the subject.
   * @param row Stored row.
   * @param subject Subject of the table it came from.
   * @returns The acceptance.
   */
  static acceptanceOf(
    row: AcceptanceColumns,
    subject: AgreementSubject,
  ): Acceptance {
    return {
      id: row.id,
      tenantId: row.tenantId,
      userId: row.userId,
      subject,
      agreementId: row.agreementId,
      versionId: row.versionId,
      version: row.version,
      sha256: row.sha256,
      method: row.method as AcceptanceMethod,
      acceptedAt: row.acceptedAt,
      revokedAt: row.revokedAt,
      evidence: {
        ip: row.ip,
        userAgent: row.userAgent,
        deviceId: row.deviceId,
        traceId: row.traceId,
        signature: row.signature,
      },
      evidenceFileId: row.evidenceFileId,
    };
  }
}
