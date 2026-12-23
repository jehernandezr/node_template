import type { EntrySide } from './entry-side.enum.ts';

/** One line of an entry: an amount on one side of one account, in the minor units of the account currency. */
export interface JournalLine {
  readonly accountCode: string;
  readonly side: EntrySide;
  /** Positive amount in minor units. */
  readonly amountMinor: number;
}

/** An entry to post: lines whose debits equal their credits in each currency. */
export interface JournalEntry {
  /** Id of the entry, from `IdGenerator`; posting the same id again returns the entry already posted. */
  readonly entryId: string;
  /** Day the entry counts on for balances and periods, as `YYYY-MM-DD`. */
  readonly valueDate: string;
  readonly description: string;
  /** Reference of the operation that caused it, such as an invoice number. */
  readonly reference: string | null;
  readonly lines: readonly JournalLine[];
}

/** An entry as the journal keeps it. */
export interface PostedEntry extends JournalEntry {
  /** Entry this one reverses, or `null`. */
  readonly reversalOf: string | null;
  /** Entry that reverses this one, or `null` while none does. */
  readonly reversedBy: string | null;
  readonly postedAt: Date;
}

/** What a reversal needs: its own id, the day it counts on and why. */
export interface ReversalRequest {
  readonly entryId: string;
  readonly valueDate: string;
  readonly description: string;
}
