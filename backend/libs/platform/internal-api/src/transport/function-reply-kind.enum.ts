/** How a direct function invocation ended, as seen by the caller. */
export enum FunctionReplyKind {
  /** The function ran and returned a payload. */
  Returned = 'returned',
  /** The function started and failed before it returned: its effects are unknown. */
  Failed = 'failed',
  /** The platform did not run the function, for example by throttling: nothing started. */
  Rejected = 'rejected',
}
