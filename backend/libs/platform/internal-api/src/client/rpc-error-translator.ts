import { ResilienceTimeoutError, TimeoutScope } from '@platform/resilience';
import {
  RpcOutcome,
  type RpcOutcome as Outcome,
  type RpcOutcomeFactory,
} from '@platform/primitives';
import { InternalApiReason } from '../contract/internal-api-reason.enum.ts';
import { RetryableOutcomeError } from './retryable-outcome.error.ts';

/** What the error translator needs to know about the RPC that failed. */
export interface RpcErrorContext {
  /** Whether any attempt was sent. */
  readonly started: boolean;
  /** Caller's cancellation signal. */
  readonly signal?: AbortSignal;
}

/** Converts what `ResilienceRegistry.execute` throws into the `RpcOutcome` of the RPC. */
export class RpcErrorTranslator {
  constructor(private readonly outcomes: RpcOutcomeFactory) {}

  /**
   * In this order:
   * - `RetryableOutcomeError`: its `outcome`.
   * - `context.signal` aborted: `uncertain` `cancelled` if `started`; otherwise, `transient-failure` `cancelled`.
   * - `ResilienceTimeoutError` with `Attempt` scope: `uncertain` `timeout`.
   * - `ResilienceTimeoutError` with `Total` scope: `uncertain` `timeout` if `started`; otherwise, `transient-failure` `deadline-exceeded`.
   * - Anything else: `outcomes.fromError(error)`.
   * @param error Failure of the attempt.
   * @param context Call, signal and deadline.
   * @returns The outcome.
   */
  translate(error: unknown, context: RpcErrorContext): Outcome<unknown> {
    if (error instanceof RetryableOutcomeError) {
      return error.outcome;
    }
    if (context.signal?.aborted === true) {
      return context.started
        ? RpcOutcome.uncertain(InternalApiReason.Cancelled)
        : RpcOutcome.transientFailure(InternalApiReason.Cancelled);
    }
    if (error instanceof ResilienceTimeoutError) {
      if (error.scope === TimeoutScope.Attempt) {
        return RpcOutcome.uncertain(InternalApiReason.Timeout);
      }
      return context.started
        ? RpcOutcome.uncertain(InternalApiReason.Timeout)
        : RpcOutcome.transientFailure(InternalApiReason.DeadlineExceeded);
    }
    return this.outcomes.fromError(error);
  }
}
