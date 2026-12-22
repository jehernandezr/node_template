import { Injectable } from '@nestjs/common';
import type { AgreementAcceptedPayload } from '@contracts/agreements';
import { TextPdf } from '../../../shared/utils/text-pdf.ts';
import type { Acceptance } from '../domain/acceptance.ts';
import type { Agreement } from '../domain/agreement.ts';
import { AgreementCatalog } from '../ports/agreement-catalog.ts';
import { EvidenceArchive } from '../ports/evidence-archive.ts';
import { SubjectAcceptances } from './subject-acceptances.ts';

/**
 * Writes the evidence PDF of an acceptance (what was accepted, by whom, when, how and from where) and has it stored
 * locked against deletion, then records its file on the acceptance. An acceptance that already has one is left alone,
 * so a repeated delivery stores nothing new.
 */
@Injectable()
export class ArchiveEvidenceUseCase {
  constructor(
    private readonly catalog: AgreementCatalog,
    private readonly acceptances: SubjectAcceptances,
    private readonly archive: EvidenceArchive,
  ) {}

  /**
   * Archives the evidence of the acceptance an event announced.
   * @param accepted The `AgreementAccepted` payload.
   * @returns The file of the evidence, or `null` when the acceptance or its agreement is gone.
   */
  async execute(accepted: AgreementAcceptedPayload): Promise<string | null> {
    const store = this.acceptances.storeAt(
      accepted.subject,
      accepted.tenantId,
      accepted.userId,
    );
    const acceptance =
      (await store.list()).find((a) => a.id === accepted.acceptanceId) ?? null;
    const agreement = await this.catalog.byId(accepted.agreementId);
    if (acceptance === null || agreement === null) {
      return null;
    }
    if (acceptance.evidenceFileId !== null) {
      return acceptance.evidenceFileId;
    }
    const fileId = await this.archive.store(
      acceptance,
      TextPdf.render({
        title: 'Evidence of acceptance',
        createdAt: acceptance.acceptedAt,
        lines: ArchiveEvidenceUseCase.linesOf(acceptance, agreement),
      }),
    );
    await store.attachEvidence(acceptance.id, fileId);
    return fileId;
  }

  /**
   * The lines of the evidence: the agreement and its version, who accepted for which subject, when and how, and what
   * the request carried.
   * @param acceptance The acceptance.
   * @param agreement Its agreement.
   * @returns The lines, in order.
   */
  static linesOf(acceptance: Acceptance, agreement: Agreement): string[] {
    const version =
      agreement.versions.find((v) => v.id === acceptance.versionId) ?? null;
    const evidence = acceptance.evidence;
    return [
      `Agreement: ${agreement.definition.title}`,
      `Key and type: ${agreement.definition.key}, ${agreement.definition.type}`,
      `Version: ${acceptance.version} (${acceptance.versionId})`,
      ...(version === null
        ? []
        : [
            `Document file: ${version.fileId}`,
            `Document language: ${version.language}`,
            `In force since: ${version.effectiveAt.toISOString()}`,
          ]),
      `Document SHA-256: ${acceptance.sha256}`,
      '',
      `Acceptance: ${acceptance.id}`,
      `Subject: ${acceptance.subject}`,
      `Tenant: ${acceptance.tenantId}`,
      `Person: ${acceptance.userId}`,
      `Method: ${acceptance.method}`,
      `Accepted at: ${acceptance.acceptedAt.toISOString()}`,
      '',
      `IP address: ${evidence.ip}`,
      `User agent: ${evidence.userAgent}`,
      ...(evidence.deviceId === null ? [] : [`Device: ${evidence.deviceId}`]),
      ...(evidence.signature === null
        ? []
        : [`Device signature: ${evidence.signature}`]),
      ...(evidence.traceId === null ? [] : [`Trace: ${evidence.traceId}`]),
    ];
  }
}
