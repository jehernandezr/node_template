/** Stable error codes of `@platform/ledger`. */
export enum LedgerErrorCode {
  UnbalancedEntry = 'PLATFORM.LEDGER.UNBALANCED_ENTRY',
  InvalidEntry = 'PLATFORM.LEDGER.INVALID_ENTRY',
  UnknownAccount = 'PLATFORM.LEDGER.UNKNOWN_ACCOUNT',
  AccountConflict = 'PLATFORM.LEDGER.ACCOUNT_CONFLICT',
  EntryConflict = 'PLATFORM.LEDGER.ENTRY_CONFLICT',
  PeriodClosed = 'PLATFORM.LEDGER.PERIOD_CLOSED',
  UnknownEntry = 'PLATFORM.LEDGER.UNKNOWN_ENTRY',
  AlreadyReversed = 'PLATFORM.LEDGER.ALREADY_REVERSED',
}
