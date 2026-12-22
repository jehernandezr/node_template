import type {
  AcceptanceView,
  AgreementVersionView,
  AgreementView,
  PendingAgreement,
} from '@contracts/agreements';
import type { Acceptance } from '../domain/acceptance.ts';
import type { Agreement } from '../domain/agreement.ts';
import type { AgreementVersion } from '../domain/agreement-version.ts';
import type { PendingVersion } from '../domain/pending-version.ts';

/** The contract views of agreements, versions and acceptances. */
export class AgreementViews {
  /**
   * The view the backoffice lists: the definition with every version.
   * @param agreement Agreement with its versions.
   * @returns Its view.
   */
  static agreement(agreement: Agreement): AgreementView {
    return {
      ...agreement.definition,
      agreementId: agreement.id,
      versions: agreement.versions.map((v) => AgreementViews.version(v)),
    };
  }

  /**
   * The view of a version, its instants as ISO strings.
   * @param version A version.
   * @returns Its view.
   */
  static version(version: AgreementVersion): AgreementVersionView {
    return {
      versionId: version.id,
      agreementId: version.agreementId,
      version: version.version,
      fileId: version.fileId,
      sha256: version.sha256,
      language: version.language,
      effectiveAt: version.effectiveAt.toISOString(),
      change: version.change,
      graceDays: version.graceDays,
      audiences: [...version.audiences],
      publishedAt: version.publishedAt.toISOString(),
    };
  }

  /**
   * What a person is shown to accept: the agreement, the version in force and whether it blocks.
   * @param agreement Agreement still to accept.
   * @param pending The version and whether it blocks.
   * @returns The pending view.
   */
  static pending(
    agreement: Agreement,
    pending: PendingVersion,
  ): PendingAgreement {
    const { definition } = agreement;
    return {
      agreementId: agreement.id,
      key: definition.key,
      type: definition.type,
      subject: definition.subject,
      requirement: definition.requirement,
      revocable: definition.revocable,
      method: definition.method,
      title: definition.title,
      versionId: pending.version.id,
      version: pending.version.version,
      fileId: pending.version.fileId,
      sha256: pending.version.sha256,
      language: pending.version.language,
      blocking: pending.blocking,
      ...(pending.dueAt === null ? {} : { dueAt: pending.dueAt.toISOString() }),
    };
  }

  /**
   * What the person sees of an acceptance: the agreement, who, which version and when, never the request it came from.
   * @param acceptance An acceptance.
   * @param agreement The agreement it accepts.
   * @returns Its view, without the evidence.
   */
  static acceptance(
    acceptance: Acceptance,
    agreement: Agreement,
  ): AcceptanceView {
    return {
      acceptanceId: acceptance.id,
      agreementId: acceptance.agreementId,
      key: agreement.definition.key,
      title: agreement.definition.title,
      revocable: agreement.definition.revocable,
      versionId: acceptance.versionId,
      version: acceptance.version,
      subject: acceptance.subject,
      acceptedBy: acceptance.userId,
      method: acceptance.method,
      acceptedAt: acceptance.acceptedAt.toISOString(),
      ...(acceptance.revokedAt === null
        ? {}
        : { revokedAt: acceptance.revokedAt.toISOString() }),
      ...(acceptance.evidenceFileId === null
        ? {}
        : { evidenceFileId: acceptance.evidenceFileId }),
    };
  }
}
