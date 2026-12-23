import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { LedgerErrorCode } from './ledger-error-code.enum.ts';

/**
 * Catalog of the `@platform/ledger` codes: a malformed entry or an unknown account is a fault of the caller, while a
 * closed period or a second reversal is a state the client can be told about.
 */
export const ledgerErrorCatalog = defineErrorCatalog(LedgerErrorCode, {
  [LedgerErrorCode.UnbalancedEntry]: ErrorSpecs.internal(
    500,
    false,
    'The debits of an entry do not equal its credits in some currency.',
  ),
  [LedgerErrorCode.InvalidEntry]: ErrorSpecs.internal(
    500,
    false,
    'An entry has fewer than two lines, a non-positive amount or a malformed value date.',
  ),
  [LedgerErrorCode.UnknownAccount]: ErrorSpecs.internal(
    500,
    false,
    'A line names an account the book does not have, or in another currency.',
  ),
  [LedgerErrorCode.AccountConflict]: ErrorSpecs.internal(
    500,
    false,
    'An account was opened again with another name, side or currency.',
  ),
  [LedgerErrorCode.EntryConflict]: ErrorSpecs.internal(
    500,
    false,
    'An entry id was posted again with other lines.',
  ),
  [LedgerErrorCode.PeriodClosed]: ErrorSpecs.pub(
    409,
    false,
    'The value date of the entry falls in a closed period.',
  ),
  [LedgerErrorCode.UnknownEntry]: ErrorSpecs.pub(
    404,
    false,
    'The entry to reverse does not exist.',
  ),
  [LedgerErrorCode.AlreadyReversed]: ErrorSpecs.pub(
    409,
    false,
    'The entry was already reversed.',
  ),
});
