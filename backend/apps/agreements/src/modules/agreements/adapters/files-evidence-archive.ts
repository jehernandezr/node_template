import { Injectable } from '@nestjs/common';
import { AgreementsLimits } from '@contracts/agreements';
import { StoreDocumentRpc } from '@contracts/files';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { RpcOutcomeKind } from '@platform/primitives';
import type { Acceptance } from '../domain/acceptance.ts';
import { EvidenceArchive } from '../ports/evidence-archive.ts';

/**
 * `EvidenceArchive` through `files.documents.store.v1`: files keeps the PDF under an S3 compliance lock for
 * `AgreementsLimits.evidenceLockDays`. The acceptance id is the idempotency key, so a retried delivery gets the file
 * the first call stored. The person who accepted is its author, under the tenant the acceptance is kept in.
 */
@Injectable()
export class FilesEvidenceArchive extends EvidenceArchive {
  constructor(private readonly client: InternalClient) {
    super();
  }

  /** @throws PeerUnavailableError if files does not store it. */
  override async store(
    acceptance: Acceptance,
    pdf: Uint8Array,
  ): Promise<string> {
    const outcome = await this.client.call(
      StoreDocumentRpc,
      {
        tenantId: acceptance.tenantId,
        createdBy: {
          userId: acceptance.userId,
          homeTenantId: acceptance.tenantId,
        },
        fileName: `acceptance-${acceptance.id}.pdf`,
        contentType: 'application/pdf',
        contentBase64: Buffer.from(pdf).toString('base64'),
        lockDays: AgreementsLimits.evidenceLockDays,
      },
      { idempotencyKey: acceptance.id },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(StoreDocumentRpc.id, outcome.kind);
    }
    return outcome.value.id;
  }
}
