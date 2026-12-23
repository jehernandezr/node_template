import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { ReconciliationErrorCode } from './reconciliation-error-code.enum.ts';

/** Catalog of the `@platform/reconciliation` codes; a bad rule set or a repeated movement is a fault of the caller. */
export const reconciliationErrorCatalog = defineErrorCatalog(
  ReconciliationErrorCode,
  {
    [ReconciliationErrorCode.GroupingWithoutKey]: ErrorSpecs.internal(
      500,
      false,
      'A many-to-one rule groups movements without a reference or counterparty to group them by.',
    ),
    [ReconciliationErrorCode.DuplicateMovement]: ErrorSpecs.internal(
      500,
      false,
      'Two movements of one side share an id.',
    ),
  },
);
