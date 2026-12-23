import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { IntegrationErrorCode } from './integration-error-code.enum.ts';

/**
 * Catalog of the `@platform/integrations` codes: what a partner sends or answers is never shown to a client, so every
 * code is internal; only a partner that does not answer in time may be retried.
 */
export const integrationErrorCatalog = defineErrorCatalog(
  IntegrationErrorCode,
  {
    [IntegrationErrorCode.InvalidSignature]: ErrorSpecs.internal(
      502,
      false,
      'A partner message carries no valid signature from a key it is known by.',
    ),
    [IntegrationErrorCode.MalformedRecord]: ErrorSpecs.internal(
      502,
      false,
      'A line of a partner file does not follow its record layout.',
    ),
    [IntegrationErrorCode.FieldOverflow]: ErrorSpecs.internal(
      500,
      false,
      'A value does not fit the field of the record layout it is written to.',
    ),
    [IntegrationErrorCode.PathOutsideRoot]: ErrorSpecs.internal(
      500,
      false,
      'A file exchange path leaves the root of the exchange.',
    ),
    [IntegrationErrorCode.FileNotFound]: ErrorSpecs.internal(
      404,
      false,
      'The file exchange has no file at that path.',
    ),
    [IntegrationErrorCode.PartnerTimeout]: ErrorSpecs.internal(
      504,
      true,
      'A partner did not answer within the time allowed.',
    ),
  },
);
