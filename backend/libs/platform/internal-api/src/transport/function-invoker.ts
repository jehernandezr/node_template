import type { FunctionReply } from './function-reply.ts';

/**
 * Port that invokes a serverless function by name and waits for its result. `@platform/adapters-aws` implements it
 * with AWS Lambda. It makes a single attempt.
 */
export abstract class FunctionInvoker {
  /**
   * Invokes `functionName` with `payload` and waits for it to return. Errors that say nothing about whether the
   * function ran, such as a network failure or an abort, propagate: the resilience registry classifies them.
   * @param functionName Name of the function.
   * @param payload JSON text of the event.
   * @param signal Aborts the wait.
   * @returns How the invocation ended.
   */
  abstract invoke(
    functionName: string,
    payload: string,
    signal?: AbortSignal,
  ): Promise<FunctionReply>;
}
