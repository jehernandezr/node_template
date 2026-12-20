/** A code sent by SMS that waits to be confirmed: whose account, to which phone, and the hash of the code. */
export interface PendingPhoneCode {
  readonly customerId: string;
  readonly phone: string;
  readonly codeHash: string;
}
