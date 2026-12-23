import { Injectable } from '@nestjs/common';
import { RecordClass, StoreDocumentRpc } from '@contracts/files';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { RpcOutcomeKind } from '@platform/primitives';
import {
  InvoiceArchive,
  type InvoiceArchiveDocument,
} from '../ports/invoice-archive.ts';

/**
 * `InvoiceArchive` through `files.documents.store.v1`: files keeps the JSON document under an S3 compliance lock for
 * the years of `RecordClass.AccountingSupport`. The batch key is the idempotency key, so a retried run gets the file
 * the first call stored. Nobody signs the archive: the tenant is the author of its own books.
 */
@Injectable()
export class FilesInvoiceArchive extends InvoiceArchive {
  private static readonly CONTENT_TYPE = 'application/json';

  constructor(private readonly client: InternalClient) {
    super();
  }

  /** @throws PeerUnavailableError if files does not store it. */
  override async store(document: InvoiceArchiveDocument): Promise<string> {
    const content = JSON.stringify({
      tenantId: document.tenantId,
      month: document.month,
      invoices: document.invoices,
    });
    const outcome = await this.client.call(
      StoreDocumentRpc,
      {
        tenantId: document.tenantId,
        createdBy: {
          userId: document.tenantId,
          homeTenantId: document.tenantId,
        },
        fileName: `invoices-${document.month}-${document.invoices.length}.json`,
        contentType: FilesInvoiceArchive.CONTENT_TYPE,
        contentBase64: Buffer.from(content, 'utf8').toString('base64'),
        recordClass: RecordClass.AccountingSupport,
      },
      { idempotencyKey: document.key },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(StoreDocumentRpc.id, outcome.kind);
    }
    return outcome.value.id;
  }
}
