import type { EntrySide } from './entry-side.enum.ts';

/** An account of the chart: its lines are in one currency and its balance grows on its normal side. */
export interface LedgerAccount {
  /** Code of the account in the chart, unique in the book. */
  readonly code: string;
  readonly name: string;
  /** Side its balance grows on: debit for assets and expenses, credit for liabilities, equity and income. */
  readonly normalSide: EntrySide;
  /** ISO 4217 code of the currency of its lines. */
  readonly currency: string;
}
