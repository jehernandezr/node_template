import type { AccountBalance, DailyMovement } from './account-balance.ts';
import type {
  JournalEntry,
  PostedEntry,
  ReversalRequest,
} from './journal-entry.ts';
import type { LedgerAccount } from './ledger-account.ts';

/**
 * The double-entry book of the tenant in scope: an append-only journal whose entries balance in each currency, its
 * accounts with their normal side and the totals per account and day. An entry is never changed: a reversal undoes it.
 * A closed period takes no more entries.
 */
export abstract class Ledger {
  /**
   * Opens an account; opening it again with the same data does nothing.
   * @param account Account to open.
   * @throws LedgerError `AccountConflict` if its code is open with other data.
   */
  abstract openAccount(account: LedgerAccount): Promise<void>;

  /**
   * The accounts of the book.
   * @returns The accounts, by code.
   */
  abstract accounts(): Promise<readonly LedgerAccount[]>;

  /**
   * Posts an entry and adds its lines to the totals of its day; posting the same entry again returns it unchanged.
   * @param entry Entry to post.
   * @param postedAt When it is posted.
   * @returns The posted entry.
   * @throws LedgerError if it breaks a rule of `Journal.check`, or `EntryConflict` if its id was posted with other lines.
   */
  abstract post(entry: JournalEntry, postedAt: Date): Promise<PostedEntry>;

  /**
   * Posts the reversal of an entry, which may lie in a closed period; the reversal itself may not.
   * @param entryId Entry to reverse.
   * @param request Id, value date and description of the reversal.
   * @param postedAt When it is posted.
   * @returns The posted reversal.
   * @throws LedgerError `UnknownEntry`, `AlreadyReversed` or a rule of `Journal.check`.
   */
  abstract reverse(
    entryId: string,
    request: ReversalRequest,
    postedAt: Date,
  ): Promise<PostedEntry>;

  /**
   * An entry of the book.
   * @param entryId Entry to read.
   * @returns The entry, or `null` when the book does not have it.
   */
  abstract find(entryId: string): Promise<PostedEntry | null>;

  /**
   * The totals of an account up to a day.
   * @param accountCode Account.
   * @param asOf Last day counted, as `YYYY-MM-DD`.
   * @returns The balance, zero for an account without lines.
   * @throws LedgerError `UnknownAccount` if the book does not have it.
   */
  abstract balance(accountCode: string, asOf: string): Promise<AccountBalance>;

  /**
   * What moved on an account each day of a range.
   * @param accountCode Account.
   * @param from First day, as `YYYY-MM-DD`.
   * @param to Last day, as `YYYY-MM-DD`.
   * @returns The days with lines, oldest first.
   */
  abstract movements(
    accountCode: string,
    from: string,
    to: string,
  ): Promise<readonly DailyMovement[]>;

  /**
   * The balance of every account up to a day; in each currency its debits equal its credits.
   * @param asOf Last day counted, as `YYYY-MM-DD`.
   * @returns The balances, by account code.
   */
  abstract trialBalance(asOf: string): Promise<readonly AccountBalance[]>;

  /**
   * Closes the periods up to a day: no entry may count on it or before. Closing an earlier day does nothing.
   * @param through Last day closed, as `YYYY-MM-DD`.
   */
  abstract closePeriod(through: string): Promise<void>;

  /**
   * The last closed day.
   * @returns The day, or `null` while no period is closed.
   */
  abstract closedThrough(): Promise<string | null>;
}
