import type { IdGenerator } from '@platform/kernel';
import {
  InvoiceArchive,
  type InvoiceArchiveDocument,
} from '../../ports/invoice-archive.ts';

/** `InvoiceArchive` that keeps each stored document by its key and returns the same file for a repeated key. */
export class RecordingInvoiceArchive extends InvoiceArchive {
  private readonly files = new Map<string, string>();
  private readonly documents: InvoiceArchiveDocument[] = [];
  private failing = false;

  constructor(private readonly ids: IdGenerator) {
    super();
  }

  override async store(document: InvoiceArchiveDocument): Promise<string> {
    if (this.failing) {
      throw new Error('files is down');
    }
    const known = this.files.get(document.key);
    if (known !== undefined) {
      return known;
    }
    const fileId = this.ids.next().toString();
    this.files.set(document.key, fileId);
    this.documents.push(document);
    return fileId;
  }

  /** Makes every later store fail, as when files does not answer. */
  failFromNowOn(): void {
    this.failing = true;
  }

  /** The documents stored, first stored first. */
  stored(): readonly InvoiceArchiveDocument[] {
    return this.documents;
  }
}
