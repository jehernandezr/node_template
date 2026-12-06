import type { ContractRegistry } from '@platform/internal-api';
import type { CallOutcome } from '@platform/primitives';
import type { InvokeOptions } from './invoke-options.js';

/**
 * Port that calls a call of another service. Retries within
 * the step budget belong to the implementation; the saga reacts to the
 * final result. A thrown error is classified with `FailureClassifier`.
 */
export abstract class CallInvoker {
  /**
   * Calls this invoker can call. When present, the saga registry
   * validates the sagas' calls against them at startup.
   */
  get contracts(): ContractRegistry | undefined {
    return undefined;
  }

  /**
   * Calls `callId` with `idempotencyKey`, which the participant must honor.
   * @param callId Call id.
   * @param input Call input.
   * @param idempotencyKey Key of the step.
   * @param options Deadline and context.
   * @returns The outcome.
   */
  abstract invoke(
    callId: string,
    input: unknown,
    idempotencyKey: string,
    options?: InvokeOptions,
  ): Promise<CallOutcome<unknown>>;
}
