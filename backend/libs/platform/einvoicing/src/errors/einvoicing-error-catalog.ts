import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { EInvoicingErrorCode } from './einvoicing-error-code.enum.ts';

/**
 * Catalog of the `@platform/einvoicing` codes: a document is built by the service that issues it, so a fault in it is
 * that service's and stays internal; only an unavailable provider may be retried.
 */
export const einvoicingErrorCatalog = defineErrorCatalog(EInvoicingErrorCode, {
  [EInvoicingErrorCode.InvalidDocument]: ErrorSpecs.internal(
    500,
    false,
    'An electronic document breaks a rule checked before it is sent to the provider.',
  ),
  [EInvoicingErrorCode.DocumentConflict]: ErrorSpecs.internal(
    409,
    false,
    'A document number was already submitted with other content.',
  ),
  [EInvoicingErrorCode.ProviderUnavailable]: ErrorSpecs.internal(
    503,
    true,
    'The technology provider did not take the document; it can be sent again.',
  ),
});
