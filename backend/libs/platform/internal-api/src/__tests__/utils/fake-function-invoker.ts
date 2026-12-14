import { FunctionInvoker } from '../../transport/function-invoker.ts';
import type { FunctionReply } from '../../transport/function-reply.ts';

/** Invocation received by a `FakeFunctionInvoker`, with its payload parsed. */
export interface RecordedInvocation {
  readonly functionName: string;
  readonly event: unknown;
  readonly signal: AbortSignal | undefined;
}

/** Test `FunctionInvoker`: records each invocation and answers with what was programmed or with a function. */
export class FakeFunctionInvoker extends FunctionInvoker {
  readonly invocations: RecordedInvocation[] = [];
  private answer: (event: unknown) => Promise<FunctionReply> = () =>
    Promise.reject(new Error('FakeFunctionInvoker has no scripted reply'));

  /** Sets the reply every later invocation returns. */
  replyWith(reply: FunctionReply): void {
    this.answer = () => Promise.resolve(reply);
  }

  /** Answers each later invocation with what `handler` returns for its parsed event, like a deployed function. */
  serveWith(handler: (event: unknown) => Promise<FunctionReply>): void {
    this.answer = handler;
  }

  /** Makes every later invocation throw `error`, like a network failure. */
  failWith(error: unknown): void {
    this.answer = () => Promise.reject(error);
  }

  override async invoke(
    functionName: string,
    payload: string,
    signal?: AbortSignal,
  ): Promise<FunctionReply> {
    const event: unknown = JSON.parse(payload);
    this.invocations.push({ functionName, event, signal });
    return this.answer(event);
  }
}
