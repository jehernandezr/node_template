import type { AccountBalance } from './account-balance.ts';
import { EntrySide } from './entry-side.enum.ts';
import { LedgerError } from './errors/ledger-error.ts';
import type {
  JournalEntry,
  PostedEntry,
  ReversalRequest,
} from './journal-entry.ts';
import type { LedgerAccount } from './ledger-account.ts';

/** The rules every book applies to an entry before posting it, and the balance of an account. Pure utility. */
export class Journal {
  private static readonly DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

  /**
   * Checks that an entry can be posted: a well-formed value date outside the closed period, at least two lines, only
   * positive whole amounts, accounts the book has and debits equal to credits in each currency.
   * @param entry Entry to check.
   * @param accounts Accounts of the book by code.
   * @param closedThrough Last closed day, or `null` while no period is closed.
   * @throws LedgerError for the first rule it breaks.
   */
  static check(
    entry: JournalEntry,
    accounts: ReadonlyMap<string, LedgerAccount>,
    closedThrough: string | null,
  ): void {
    if (!Journal.DAY.test(entry.valueDate)) {
      throw LedgerError.invalid(entry.entryId, 'malformed value date');
    }
    if (entry.lines.length < 2) {
      throw LedgerError.invalid(entry.entryId, 'fewer than two lines');
    }
    const net = new Map<string, number>();
    for (const line of entry.lines) {
      if (!Number.isSafeInteger(line.amountMinor) || line.amountMinor <= 0) {
        throw LedgerError.invalid(entry.entryId, 'a non-positive amount');
      }
      const account = accounts.get(line.accountCode);
      if (account === undefined) {
        throw LedgerError.unknownAccount(line.accountCode);
      }
      const signed =
        line.side === EntrySide.Debit ? line.amountMinor : -line.amountMinor;
      net.set(account.currency, (net.get(account.currency) ?? 0) + signed);
    }
    for (const [currency, total] of net) {
      if (total !== 0) {
        throw LedgerError.unbalanced(entry.entryId, currency);
      }
    }
    if (closedThrough !== null && entry.valueDate <= closedThrough) {
      throw LedgerError.periodClosed(entry.valueDate, closedThrough);
    }
  }

  /**
   * Checks that a day is a well-formed `YYYY-MM-DD`.
   * @param day Day to check.
   * @throws LedgerError `InvalidEntry` if it is not.
   */
  static checkDay(day: string): void {
    if (!Journal.DAY.test(day)) {
      throw LedgerError.invalid(day, 'malformed day');
    }
  }

  /**
   * The entry that undoes another: its lines on the opposite sides.
   * @param entry Entry to reverse.
   * @param request Id, value date and description of the reversal.
   * @returns The reversal, ready to post.
   */
  static reversal(entry: PostedEntry, request: ReversalRequest): JournalEntry {
    return {
      entryId: request.entryId,
      valueDate: request.valueDate,
      description: request.description,
      reference: entry.reference,
      lines: entry.lines.map((line) => ({
        accountCode: line.accountCode,
        side:
          line.side === EntrySide.Debit ? EntrySide.Credit : EntrySide.Debit,
        amountMinor: line.amountMinor,
      })),
    };
  }

  /**
   * Whether a repeated post carries the entry already posted under its id.
   * @param posted Entry the book has.
   * @param entry Entry posted again.
   * @returns `true` when the date, texts and lines are the same.
   */
  static sameEntry(posted: JournalEntry, entry: JournalEntry): boolean {
    return (
      posted.valueDate === entry.valueDate &&
      posted.description === entry.description &&
      posted.reference === entry.reference &&
      posted.lines.length === entry.lines.length &&
      posted.lines.every((line, index) => {
        const other = entry.lines[index];
        return (
          other !== undefined &&
          other.accountCode === line.accountCode &&
          other.side === line.side &&
          other.amountMinor === line.amountMinor
        );
      })
    );
  }

  /**
   * The balance of an account from its totals, positive on its normal side.
   * @param account Account.
   * @param debitMinor Sum of its debits.
   * @param creditMinor Sum of its credits.
   * @returns The balance.
   */
  static balance(
    account: LedgerAccount,
    debitMinor: number,
    creditMinor: number,
  ): AccountBalance {
    return {
      accountCode: account.code,
      currency: account.currency,
      debitMinor,
      creditMinor,
      balanceMinor:
        account.normalSide === EntrySide.Debit
          ? debitMinor - creditMinor
          : creditMinor - debitMinor,
    };
  }

  /**
   * Whether an account was opened again with the same data.
   * @param open Account the book has.
   * @param account Account opened again.
   * @returns `true` when name, side and currency match.
   */
  static sameAccount(open: LedgerAccount, account: LedgerAccount): boolean {
    return (
      open.name === account.name &&
      open.normalSide === account.normalSide &&
      open.currency === account.currency
    );
  }
}
