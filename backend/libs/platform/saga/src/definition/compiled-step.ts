import type { CallDefinition } from '@contracts/platform';
import type { ForwardEntry } from './forward-entry.ts';

/** Validated step, ready for the engine to run. */
export interface CompiledStep<TState> {
  readonly index: number;
  readonly callId: string;
  /**
   * Compensation call; `null` for forward-only steps and
   * for read-only ones, which have nothing to undo and are skipped when compensating.
   */
  readonly compensationCallId: string | null;
  /** Retried until it completes and never undone; only the last steps of a saga can be forward-only. */
  readonly forwardOnly: boolean;
  /** Contract of the call. At startup, idempotency and time budgets are verified against it. */
  readonly definition: CallDefinition;
  /** `transient-failure` reasons that are participant progress and do not spend suspensions. */
  readonly progressReasons: ReadonlySet<string>;
  input(state: TState): unknown;
  onSuccess(state: TState, output: unknown): void;
  compensationInput(state: TState, forward: ForwardEntry): unknown;
}
