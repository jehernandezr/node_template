import type { AccountBalance, DailyMovement } from './account-balance.ts';
import { EntrySide } from './entry-side.enum.ts';
import { LedgerError } from './errors/ledger-error.ts';
import { Journal } from './journal.ts';
import type {
  JournalEntry,
  PostedEntry,
  ReversalRequest,
} from './journal-entry.ts';
import type { LedgerAccount } from './ledger-account.ts';
import { Ledger } from './ledger.ts';

/** `Ledger` of one book kept in memory, for tests and local runs. */
export class InMemoryLedger extends Ledger {
  private readonly open = new Map<string, LedgerAccount>();
  private readonly entries = new Map<string, PostedEntry>();
  private readonly days = new Map<string, Map<string, DailyMovement>>();
  private closed: string | null = null;

  override async openAccount(account: LedgerAccount): Promise<void> {
    const known = this.open.get(account.code);
    if (known === undefined) {
      this.open.set(account.code, { ...account });
    } else if (!Journal.sameAccount(known, account)) {
      throw LedgerError.accountConflict(account.code);
    }
  }

  override async accounts(): Promise<readonly LedgerAccount[]> {
    return [...this.open.values()].sort((a, b) => a.code.localeCompare(b.code));
  }

  override async post(
    entry: JournalEntry,
    postedAt: Date,
  ): Promise<PostedEntry> {
    return this.append(entry, null, postedAt);
  }

  override async reverse(
    entryId: string,
    request: ReversalRequest,
    postedAt: Date,
  ): Promise<PostedEntry> {
    const original = this.entries.get(entryId);
    if (original === undefined) {
      throw LedgerError.unknownEntry(entryId);
    }
    if (original.reversedBy !== null) {
      const known = this.entries.get(original.reversedBy);
      if (original.reversedBy === request.entryId && known !== undefined) {
        return known;
      }
      throw LedgerError.alreadyReversed(entryId);
    }
    const reversal = this.append(
      Journal.reversal(original, request),
      entryId,
      postedAt,
    );
    this.entries.set(entryId, { ...original, reversedBy: reversal.entryId });
    return reversal;
  }

  override async find(entryId: string): Promise<PostedEntry | null> {
    return this.entries.get(entryId) ?? null;
  }

  override async balance(
    accountCode: string,
    asOf: string,
  ): Promise<AccountBalance> {
    const account = this.open.get(accountCode);
    if (account === undefined) {
      throw LedgerError.unknownAccount(accountCode);
    }
    return this.balanceOf(account, asOf);
  }

  override async movements(
    accountCode: string,
    from: string,
    to: string,
  ): Promise<readonly DailyMovement[]> {
    return [...(this.days.get(accountCode)?.values() ?? [])]
      .filter((movement) => movement.day >= from && movement.day <= to)
      .sort((a, b) => a.day.localeCompare(b.day));
  }

  override async trialBalance(
    asOf: string,
  ): Promise<readonly AccountBalance[]> {
    return (await this.accounts()).map((account) =>
      this.balanceOf(account, asOf),
    );
  }

  override async closePeriod(through: string): Promise<void> {
    Journal.checkDay(through);
    if (this.closed === null || through > this.closed) {
      this.closed = through;
    }
  }

  override async closedThrough(): Promise<string | null> {
    return this.closed;
  }

  private append(
    entry: JournalEntry,
    reversalOf: string | null,
    postedAt: Date,
  ): PostedEntry {
    const known = this.entries.get(entry.entryId);
    if (known !== undefined) {
      if (Journal.sameEntry(known, entry) && known.reversalOf === reversalOf) {
        return known;
      }
      throw LedgerError.entryConflict(entry.entryId);
    }
    Journal.check(entry, this.open, this.closed);
    const posted: PostedEntry = {
      ...entry,
      lines: entry.lines.map((line) => ({ ...line })),
      reversalOf,
      reversedBy: null,
      postedAt,
    };
    this.entries.set(entry.entryId, posted);
    for (const line of entry.lines) {
      const days = this.days.get(line.accountCode) ?? new Map();
      const day = days.get(entry.valueDate) ?? {
        day: entry.valueDate,
        debitMinor: 0,
        creditMinor: 0,
      };
      days.set(entry.valueDate, {
        day: entry.valueDate,
        debitMinor:
          day.debitMinor +
          (line.side === EntrySide.Debit ? line.amountMinor : 0),
        creditMinor:
          day.creditMinor +
          (line.side === EntrySide.Credit ? line.amountMinor : 0),
      });
      this.days.set(line.accountCode, days);
    }
    return posted;
  }

  private balanceOf(account: LedgerAccount, asOf: string): AccountBalance {
    let debit = 0;
    let credit = 0;
    for (const movement of this.days.get(account.code)?.values() ?? []) {
      if (movement.day <= asOf) {
        debit += movement.debitMinor;
        credit += movement.creditMinor;
      }
    }
    return Journal.balance(account, debit, credit);
  }
}
