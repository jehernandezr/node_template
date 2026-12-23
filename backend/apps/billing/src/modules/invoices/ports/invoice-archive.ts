import type { Invoice as InvoiceView } from '@contracts/billing';

/** The invoices of a tenant month, as the document an archive stores. */
export interface InvoiceArchiveDocument {
  readonly tenantId: string;
  /** Month the invoices were issued in, as `YYYY-MM`. */
  readonly month: string;
  /** Names this batch of the month, so a retry stores it once. */
  readonly key: string;
  readonly invoices: readonly InvoiceView[];
}

/** Where the archives of closed months are kept, under the lock their kind of record requires by law. */
export abstract class InvoiceArchive {
  /**
   * Stores the archive of a batch of invoices; storing the same key again returns the file stored the first time.
   * @param document Tenant, month, key and invoices.
   * @returns The id of the stored file.
   */
  abstract store(document: InvoiceArchiveDocument): Promise<string>;
}
