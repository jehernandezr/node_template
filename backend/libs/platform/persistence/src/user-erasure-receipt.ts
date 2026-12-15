/** What an erase returns to the caller: since when the user is hidden. */
export interface UserErasureReceipt {
  readonly userId: string;
  /** ISO instant of the first erase; repeating it keeps this one. */
  readonly erasedAt: string;
}
