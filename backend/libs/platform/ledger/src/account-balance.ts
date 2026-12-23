/** Totals of an account up to a day. */
export interface AccountBalance {
  readonly accountCode: string;
  readonly currency: string;
  readonly debitMinor: number;
  readonly creditMinor: number;
  /** Debits minus credits for a debit-normal account, credits minus debits for a credit-normal one. */
  readonly balanceMinor: number;
}

/** What moved on an account in one day. */
export interface DailyMovement {
  /** Day, as `YYYY-MM-DD`. */
  readonly day: string;
  readonly debitMinor: number;
  readonly creditMinor: number;
}
