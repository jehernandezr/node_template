import type { ElectronicDocumentType } from '../documents/electronic-document-type.enum.ts';
import type { ElectronicDocument } from '../documents/electronic-document.ts';
import type { Submission } from './submission.ts';

/**
 * Port to a DIAN technology provider: it signs a document, sends it to DIAN and keeps DIAN's answer. A document is
 * known by its type and number, so submitting it again returns what was answered the first time.
 */
export abstract class ElectronicInvoicing {
  /**
   * Sends a document to DIAN through the provider.
   * @param document The document; checked with `ElectronicDocuments.check` first.
   * @returns Its submission; a rejection is a status, not an error.
   * @throws EInvoicingError `INVALID_DOCUMENT` before sending, `DOCUMENT_CONFLICT` when the number was sent with other
   * content and `PROVIDER_UNAVAILABLE` when the provider did not take it.
   */
  abstract submit(document: ElectronicDocument): Promise<Submission>;

  /**
   * Reads the last answer about a submitted document, to follow one DIAN left pending.
   * @param type Type of the document.
   * @param number Number of the document.
   * @returns Its submission, or `null` when it was never sent.
   */
  abstract find(
    type: ElectronicDocumentType,
    number: string,
  ): Promise<Submission | null>;
}
