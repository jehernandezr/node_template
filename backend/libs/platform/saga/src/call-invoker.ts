import { type ContractRegistry } from '@platform/internal-api';
import { type CallOutcome, type Deadline } from '@platform/primitives';
import { type SagaCallContext } from './saga-instance.ts';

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

/** Per-call values that the engine hands to the invoker. */
export interface InvokeOptions {
  /** Aborts when the step budget runs out. */
  readonly signal?: AbortSignal;
  /**
   * Budget of this step. The invoker passes it to the client, which trims
   * its attempts to it and sends the remainder to the server as the idempotency lease.
   */
  readonly deadline?: Deadline;
  /**
   * Context saved with the instance (tenant, actor, traceparent). It is the
   * same on every attempt and after a recovery, so the participant
   * builds its idempotency key the same way.
   */
  readonly context?: SagaCallContext;
}
