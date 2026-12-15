/** What a restore returns to the caller: whether the user was still hidden. */
export interface UserRestoreReceipt {
  readonly userId: string;
  readonly restored: boolean;
}
