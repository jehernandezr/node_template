import type { FunctionReplyKind } from './function-reply-kind.enum.ts';

/** The function ran and returned `payload`, the JSON text of its result. */
export interface ReturnedFunctionReply {
  readonly kind: FunctionReplyKind.Returned;
  readonly payload: string;
}

/** The function started and failed; `error` names the failure, without its detail. */
export interface FailedFunctionReply {
  readonly kind: FunctionReplyKind.Failed;
  readonly error: string;
}

/** The platform refused to run the function; `error` names the refusal. */
export interface RejectedFunctionReply {
  readonly kind: FunctionReplyKind.Rejected;
  readonly error: string;
}

/** What a `FunctionInvoker` reports about one invocation. */
export type FunctionReply =
  ReturnedFunctionReply | FailedFunctionReply | RejectedFunctionReply;
