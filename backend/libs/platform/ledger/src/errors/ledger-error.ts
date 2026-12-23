import { FailureKind, PlatformError } from '@platform/kernel';
import { LedgerErrorCode } from './ledger-error-code.enum.ts';

/** Error of `@platform/ledger`. None is fixed by retrying. */
export class LedgerError extends PlatformError {
  override readonly code: LedgerErrorCode;

  private constructor(code: LedgerErrorCode, message: string) {
    super(message, { failureKind: FailureKind.Permanent });
    this.code = code;
  }

  /**
   * The debits of an entry do not equal its credits in a currency.
   * @param entryId Entry at fault.
   * @param currency Currency that does not balance.
   * @returns The error.
   */
  static unbalanced(entryId: string, currency: string): LedgerError {
    return new LedgerError(
      LedgerErrorCode.UnbalancedEntry,
      `entry ${entryId} does not balance in ${currency}`,
    );
  }

  /**
   * An entry is malformed.
   * @param entryId Entry at fault.
   * @param reason What is wrong with it.
   * @returns The error.
   */
  static invalid(entryId: string, reason: string): LedgerError {
    return new LedgerError(
      LedgerErrorCode.InvalidEntry,
      `entry ${entryId}: ${reason}`,
    );
  }

  /**
   * A line names an account the book does not have.
   * @param accountCode Account named.
   * @returns The error.
   */
  static unknownAccount(accountCode: string): LedgerError {
    return new LedgerError(
      LedgerErrorCode.UnknownAccount,
      `account ${accountCode} is not in the book`,
    );
  }

  /**
   * An account was opened again with different data.
   * @param accountCode Account at fault.
   * @returns The error.
   */
  static accountConflict(accountCode: string): LedgerError {
    return new LedgerError(
      LedgerErrorCode.AccountConflict,
      `account ${accountCode} is already open with other data`,
    );
  }

  /**
   * An entry id was posted again with other content.
   * @param entryId Entry at fault.
   * @returns The error.
   */
  static entryConflict(entryId: string): LedgerError {
    return new LedgerError(
      LedgerErrorCode.EntryConflict,
      `entry ${entryId} was already posted with other lines`,
    );
  }

  /**
   * The value date falls in a closed period.
   * @param valueDate Date of the entry.
   * @param closedThrough Last closed day.
   * @returns The error.
   */
  static periodClosed(valueDate: string, closedThrough: string): LedgerError {
    return new LedgerError(
      LedgerErrorCode.PeriodClosed,
      `${valueDate} is in the period closed through ${closedThrough}`,
    );
  }

  /**
   * The entry to reverse does not exist.
   * @param entryId Entry asked for.
   * @returns The error.
   */
  static unknownEntry(entryId: string): LedgerError {
    return new LedgerError(
      LedgerErrorCode.UnknownEntry,
      `entry ${entryId} does not exist`,
    );
  }

  /**
   * The entry was already reversed.
   * @param entryId Entry asked for.
   * @returns The error.
   */
  static alreadyReversed(entryId: string): LedgerError {
    return new LedgerError(
      LedgerErrorCode.AlreadyReversed,
      `entry ${entryId} was already reversed`,
    );
  }
}
