import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { RegulatoryReportsErrorCode } from './regulatory-reports-error-code.enum.ts';

/**
 * Catalog of the `@platform/regulatory-reports` codes. All are public: the accountant fixes the data or the
 * submission and generates the report again.
 */
export const regulatoryReportsErrorCatalog = defineErrorCatalog(
  RegulatoryReportsErrorCode,
  {
    [RegulatoryReportsErrorCode.InvalidRow]: ErrorSpecs.pub(
      422,
      false,
      'A row of the report lacks a required field, has a value of the wrong kind or length, or repeats the key of another row.',
    ),
    [RegulatoryReportsErrorCode.NoVersion]: ErrorSpecs.pub(
      422,
      false,
      'No version of the format covers the year asked for.',
    ),
    [RegulatoryReportsErrorCode.InvalidSubmission]: ErrorSpecs.pub(
      422,
      false,
      'The submission number, dates or period of the report are out of range.',
    ),
  },
);
